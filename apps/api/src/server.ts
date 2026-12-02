import { app } from './app.js';
import { pool } from './db.js';
import { expireOrders,processCarrierCallbacks } from './commerce.js';
import { sendPendingEmail } from './integrations.js';
import { Queue,Worker } from 'bullmq';

const redis=new URL(process.env.REDIS_URL ?? 'redis://127.0.0.1:56379');
const connection={host:redis.hostname,port:Number(redis.port || 6379)};
const queue=new Queue('marketsphere-maintenance',{connection});
const worker=new Worker('marketsphere-maintenance',async job=>{
  if(job.name!=='maintenance') throw new Error('Unknown maintenance job');
  await expireOrders();
  await processCarrierCallbacks();
  await sendPendingEmail();
  await pool.query("DELETE FROM carts WHERE updated_at<now()-interval '30 days'");
  await pool.query('DELETE FROM sessions WHERE expires_at<=now()');
  await pool.query('DELETE FROM password_resets WHERE expires_at<=now()');
},{connection});
queue.on('error',error=>console.error(JSON.stringify({event:'queue_error',name:error.name})));
worker.on('error',error=>console.error(JSON.stringify({event:'worker_error',name:error.name})));
worker.on('failed',(job,error)=>console.error(JSON.stringify({event:'job_failed',id:job?.id,name:error.name})));
void queue.upsertJobScheduler('commerce-maintenance',{every:30000},{name:'maintenance',data:{},opts:{attempts:3,backoff:{type:'exponential',delay:2000},removeOnComplete:30,removeOnFail:100}}).catch(error=>console.error(JSON.stringify({event:'scheduler_failed',name:error.name})));
const port=Number(process.env.PORT ?? 4100);
const server=app.listen(port,process.env.HOST ?? '127.0.0.1',()=>console.log(JSON.stringify({event:'listening',port})));
async function stop() {
  server.close();
  await worker.close();
  await queue.close();
  await pool.end();
}
process.once('SIGINT',()=>void stop());
process.once('SIGTERM',()=>void stop());
