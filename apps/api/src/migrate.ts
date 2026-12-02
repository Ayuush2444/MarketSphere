import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pool, transaction } from './db.js';

try {
  await transaction(async client => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('marketsphere-migrations'))");
    await client.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, digest text NOT NULL, applied_at timestamptz DEFAULT now())');
    const directory = new URL('../migrations/', import.meta.url);
    for (const name of (await readdir(directory)).filter(name => name.endsWith('.sql')).sort()) {
      const source = await readFile(new URL(name, directory), 'utf8');
      const digest = createHash('sha256').update(source).digest('hex');
      const prior = await client.query('SELECT digest FROM migrations WHERE name=$1', [name]);
      if (prior.rowCount) {
        if (prior.rows[0].digest !== digest) throw new Error('Applied migration has changed: ' + name);
        continue;
      }
      await client.query(source);
      await client.query('INSERT INTO migrations(name,digest) VALUES($1,$2)', [name,digest]);
      console.log('Applied ' + name);
    }
  });
} finally {
  await pool.end();
}
