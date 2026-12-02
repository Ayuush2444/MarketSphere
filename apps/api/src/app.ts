import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { auth } from './auth.js';
import { catalog } from './catalog.js';
import { commerce } from './commerce.js';
import { operations } from './operations.js';
import { intelligence } from './intelligence.js';
import { integrations } from './integrations.js';
import { pool } from './db.js';
import { errors,identify,missing,Problem } from './http.js';

export const app=express();
app.disable('x-powered-by');
app.use(identify,helmet(),cookieParser());
app.use((req,res,next)=>{
  const began=performance.now();
  res.on('finish',()=>{
    if(process.env.NODE_ENV==='test') return;
    console.log(JSON.stringify({event:'request',requestId:res.getHeader('X-Request-ID'),method:req.method,
      route:req.route?.path ?? 'unmatched',status:res.statusCode,durationMs:Math.round(performance.now()-began)}));
  });
  next();
});
app.use((req,res,next)=>{
  const origin=req.header('Origin');
  const allowed=[process.env.FRONTEND_URL ?? 'http://127.0.0.1:4300'];
  if(origin) {
    res.vary('Origin');
    if(!allowed.includes(origin)) {
      next(new Problem(403,'ORIGIN_FORBIDDEN','This request origin is unavailable.'));
      return;
    }
    res.set('Access-Control-Allow-Origin',origin);
    res.set('Access-Control-Allow-Credentials','true');
    res.set('Access-Control-Allow-Headers','Content-Type, Idempotency-Key');
    res.set('Access-Control-Allow-Methods','GET,POST,PUT,PATCH,DELETE,OPTIONS');
  }
  if(req.method==='OPTIONS') {res.status(204).end();return;}
  next();
});
app.use(rateLimit({windowMs:60_000,limit:300,handler:(_req,res,next)=>next(new Problem(429,'RATE_LIMITED','Try again in a minute.'))}));
app.use(express.json({limit:'256kb'}));
app.get('/health',(_req,res)=>{res.json({status:'ok',service:'marketplace-api'});});
app.get('/ready',async(_req,res)=>{
  try {await pool.query('SELECT 1');res.json({status:'ready',postgres:true});}
  catch {res.status(503).json({status:'unavailable',postgres:false});}
});
app.use('/api/v1/auth',auth);
app.use('/api/v1',catalog,commerce,operations,intelligence,integrations);
app.use((_req,_res,next)=>next(missing()));
app.use(errors);
