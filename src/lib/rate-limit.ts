import {createHash} from 'node:crypto';import {db} from './db';
/** Shared DB rate limit across instances; per-email guard. Add WAF/IP limits in production. */
export async function allowLoginAttempt(email:string){
 const key=createHash('sha256').update('login:'+email).digest('hex');
 const rows=await db()`INSERT INTO auth_attempts(key,attempts,window_started) VALUES(${key},1,NOW()) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN auth_attempts.window_started<NOW()-INTERVAL '15 minutes' THEN 1 ELSE auth_attempts.attempts+1 END,window_started=CASE WHEN auth_attempts.window_started<NOW()-INTERVAL '15 minutes' THEN NOW() ELSE auth_attempts.window_started END RETURNING attempts`;
 return Number(rows[0].attempts)<=8;
}
export async function clearLoginAttempts(email:string){const key=createHash('sha256').update('login:'+email).digest('hex');await db()`DELETE FROM auth_attempts WHERE key=${key}`;}
