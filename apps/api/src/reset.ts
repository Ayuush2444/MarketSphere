import { createReset } from './auth.js';
import { pool } from './db.js';
try {
  if(!process.argv[2]) throw new Error('Supply the local account email.');
  console.log(await createReset(process.argv[2].toLowerCase()));
} finally { await pool.end(); }
