import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

export class Problem extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export const missing = () => new Problem(404,'NOT_FOUND','The requested resource was unavailable.');
export const conflict = (message: string) => new Problem(409,'CONFLICT',message);
export const text = z.string().trim().min(1).max(200);
export const uuid = z.uuid();
export const cents = z.number().int().min(1).max(1000000);
export const quantity = z.number().int().min(1).max(99);
export const key = z.string().regex(/^[\w.-]{8,100}$/);
export function identify(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Request-ID', randomUUID());
  next();
}
export function errors(error: any,_req: Request,res: Response,_next: NextFunction) {
  const requestId = res.getHeader('X-Request-ID');
  if (error instanceof z.ZodError) {
    res.status(400).json({error:{code:'INVALID_INPUT',message:error.issues.map(i => [i.path.join('.'),i.message].filter(Boolean).join(' ')).join('. '),requestId}});
    return;
  }
  if (error instanceof Problem) {
    res.status(error.status).json({error:{code:error.code,message:error.message,requestId}});
    return;
  }
  if (error.status === 400 || error.status === 413) {
    res.status(error.status).json({error:{code:'INVALID_BODY',message:'Invalid request body.',requestId}});
    return;
  }
  if (error.code === '23505') {
    res.status(409).json({error:{code:'DUPLICATE',message:'This record already exists.',requestId}});
    return;
  }
  console.error(JSON.stringify({level:'error',requestId,code:error.code ?? error.name}));
  res.status(500).json({error:{code:'INTERNAL',message:'The request could not be completed.',requestId}});
}
