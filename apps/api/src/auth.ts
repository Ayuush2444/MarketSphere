import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router, type Request, type Response, type NextFunction } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type pg from 'pg';
import { pool, transaction } from './db.js';
import { missing, Problem, text } from './http.js';

const derive = promisify(scrypt);
const cookie = 'ms_session';
const age = 7 * 24 * 60 * 60 * 1000;
const secure = process.env.SECURE_COOKIES === 'true';
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const password = z.string().min(12).max(128);
const email = z.email().transform(value => value.toLowerCase());
const roles = ['customer','seller','warehouse','support','admin'] as const;
export type Role = typeof roles[number];
export type User = {id: string; name: string; email: string; role: Role};
declare module 'express-serve-static-core' {
  interface Request { account?: User }
}

export async function hashPassword(value: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(value,salt,64) as Buffer;
  return salt + ':' + hash.toString('hex');
}
async function match(value: string, stored?: string) {
  const [salt, encoded] = (stored ?? '00000000000000000000000000000000:' + '00'.repeat(64)).split(':');
  const actual = await derive(value,salt,64) as Buffer;
  return timingSafeEqual(actual,Buffer.from(encoded,'hex')) && !!stored;
}
async function issue(client: pg.PoolClient, id: string) {
  const token = randomBytes(32).toString('base64url');
  await client.query('INSERT INTO sessions VALUES($1,$2,$3)',[digest(token),id,new Date(Date.now()+age)]);
  return token;
}
function setSession(res: Response, token: string) {
  res.cookie(cookie,token,{httpOnly:true,sameSite:'strict',secure,maxAge:age,path:'/'});
}
export function authorize(...allowed: Role[]) {
  return async (req: Request,_res: Response,next: NextFunction) => {
    const token = req.cookies[cookie];
    if (typeof token !== 'string' || token.length !== 43) throw new Problem(401,'UNAUTHENTICATED','Sign in to continue.');
    const result = await pool.query<User>('SELECT u.id,u.name,u.email,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE token_hash=$1 AND expires_at>now() AND active',[digest(token)]);
    const account = result.rows[0];
    if (!account) throw new Problem(401,'UNAUTHENTICATED','Sign in to continue.');
    if (allowed.length && !allowed.includes(account.role)) throw new Problem(403,'FORBIDDEN','This action is unavailable for your role.');
    req.account = account;
    next();
  };
}
export const auth = Router();
auth.use(['/login','/register','/reset'],rateLimit({windowMs:60_000,limit:30,handler:(_req,_res,next)=>next(new Problem(429,'AUTH_RATE_LIMITED','Try again in a minute.'))}));
auth.post('/register',async (req,res) => {
  const input = z.object({email,name:text,password,role:z.enum(['customer','seller']).default('customer'),store:text.optional(),business:text.optional(),contact:text.optional()}).parse(req.body);
  if(input.role==='seller' && !(input.store && input.business && input.contact)) throw new Problem(400,'INCOMPLETE_SELLER','Provide store, business and contact details.');
  const hashed = await hashPassword(input.password);
  const user = await transaction(async client => {
    const result = await client.query<User>('INSERT INTO users(email,name,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id,name,email,role',[input.email,input.name,hashed,input.role]);
    const user = result.rows[0];
    if(input.role==='seller') await client.query('INSERT INTO sellers(user_id,store,business,contact) VALUES($1,$2,$3,$4)',[user.id,input.store,input.business,input.contact]);
    return user;
  });
  res.status(201).json(user);
});
auth.post('/login',async (req,res) => {
  const input = z.object({email,password:z.string().max(128)}).parse(req.body);
  const account = (await pool.query('SELECT id,name,email,role,active,password_hash FROM users WHERE email=$1',[input.email])).rows[0];
  if (!(await match(input.password,account?.password_hash)) || !account.active) throw new Problem(401,'INVALID_LOGIN','Email or password was incorrect.');
  const token = await transaction(async client => {
    if (typeof req.cookies[cookie] === 'string') await client.query('DELETE FROM sessions WHERE token_hash=$1',[digest(req.cookies[cookie])]);
    return issue(client,account.id);
  });
  setSession(res,token);
  const { id,name,email:address,role } = account;
  res.json({id,name,email:address,role});
});
auth.post('/refresh',authorize(),async (req,res) => {
  const token = await transaction(async client => {
    const result = await client.query('DELETE FROM sessions WHERE token_hash=$1 AND expires_at>now() RETURNING user_id',[digest(req.cookies[cookie])]);
    if (!result.rowCount) throw new Problem(401,'UNAUTHENTICATED','Sign in to continue.');
    return issue(client,result.rows[0].user_id);
  });
  setSession(res,token);
  res.status(204).end();
});
auth.post('/logout',async (req,res) => {
  if (typeof req.cookies[cookie] === 'string') await pool.query('DELETE FROM sessions WHERE token_hash=$1',[digest(req.cookies[cookie])]);
  res.clearCookie(cookie,{httpOnly:true,sameSite:'strict',secure,path:'/'});
  res.status(204).end();
});
auth.get('/me',authorize(),(req,res) => {res.json(req.account);});
auth.patch('/me',authorize(),async (req,res) => {
  const {name} = z.object({name:text}).parse(req.body);
  const result = await pool.query('UPDATE users SET name=$1 WHERE id=$2 RETURNING id,name,email,role',[name,req.account!.id]);
  res.json(result.rows[0]);
});
auth.post('/reset',async (req,res) => {
  const input = z.object({email,token:z.string().length(43),password}).parse(req.body);
  const hashed = await hashPassword(input.password);
  await transaction(async client => {
    const result = await client.query('DELETE FROM password_resets WHERE token_hash=$1 AND expires_at>now() AND user_id=(SELECT id FROM users WHERE email=$2) RETURNING user_id',[digest(input.token),input.email]);
    if(!result.rowCount) throw missing();
    await client.query('UPDATE users SET password_hash=$1 WHERE id=$2',[hashed,result.rows[0].user_id]);
    await client.query('DELETE FROM sessions WHERE user_id=$1',[result.rows[0].user_id]);
  });
  res.status(204).end();
});
export async function createReset(email: string) {
  const token = randomBytes(32).toString('base64url');
  const result = await pool.query("INSERT INTO password_resets SELECT id,$1,now()+interval '15 minutes' FROM users WHERE email=$2 ON CONFLICT(user_id) DO UPDATE SET token_hash=EXCLUDED.token_hash,expires_at=EXCLUDED.expires_at",[digest(token),email]);
  if(!result.rowCount) throw missing();
  return token;
}
