import {writeFile,mkdir} from 'node:fs/promises';
import {pool,transaction} from './db.js';

try {
  const samples=await transaction(async client=>{
    await client.query(`CREATE TEMP TABLE search_benchmark AS
      SELECT id,CASE WHEN id%1000=0 THEN 'studio headphones' ELSE 'everyday home item' END title
      FROM generate_series(1,50000) id`);
    await client.query('ANALYZE search_benchmark');
    const query="EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) SELECT id FROM search_benchmark WHERE to_tsvector('simple',title) @@ websearch_to_tsquery('simple','headphones')";
    const before=[];
    for(let index=0;index<5;index++) before.push((await client.query(query)).rows[0]['QUERY PLAN'][0]);
    await client.query("CREATE INDEX bench_search_gin ON search_benchmark USING gin (to_tsvector('simple',title))");
    await client.query('ANALYZE search_benchmark');
    const after=[];
    for(let index=0;index<5;index++) after.push((await client.query(query)).rows[0]['QUERY PLAN'][0]);
    return {rows:50000,matching:50,before,after};
  });
  const folder=new URL('../../../evidence/benchmarks/',import.meta.url);
  await mkdir(folder,{recursive:true});
  await writeFile(new URL('search-plans.json',folder),JSON.stringify(samples,null,2));
  console.log(JSON.stringify({rows:samples.rows,before_ms:samples.before.map(p=>p['Execution Time']),after_ms:samples.after.map(p=>p['Execution Time'])}));
} finally {await pool.end();}
