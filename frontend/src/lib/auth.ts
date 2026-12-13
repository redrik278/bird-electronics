import { scrypt as scryptCallback,randomBytes,createHash,timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { NextRequest } from 'next/server';
import { db } from './db';
const scrypt=promisify(scryptCallback);
export const SESSION_COOKIE='bird_session';
export async function hashPassword(password:string):Promise<string>{
 const salt=randomBytes(16).toString('hex'); const hash=(await scrypt(password,salt,64)) as Buffer;
 return `${salt}:${hash.toString('hex')}`;
}
export async function verifyPassword(password:string,stored:string){
 const [salt,encoded]=stored.split(':');
 if(!salt||!encoded||!/^[a-f0-9]{128}$/i.test(encoded)) return false;
 const hash=(await scrypt(password,salt,64)) as Buffer;
 return timingSafeEqual(hash,Buffer.from(encoded,'hex'));
}
export const tokenHash=(token:string)=>createHash('sha256').update(token).digest('hex');
export function newSessionToken(){return randomBytes(32).toString('base64url');}
export type Identity={id:string;email:string;name:string;role:'customer'|'admin'};
export async function sessionFor(req:NextRequest):Promise<Identity|null>{
 const token=req.cookies.get(SESSION_COOKIE)?.value;
 if(!token||!process.env.DATABASE_URL) return null;
 const rows=await db()`SELECT u.id::text,u.email,u.full_name AS name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=${tokenHash(token)} AND s.expires_at>NOW() AND u.active=true LIMIT 1`;
 if(!rows.length) return null;
 return rows[0] as Identity;
}
export function sameOrigin(req:NextRequest){
 const origin=req.headers.get('origin');
 if(!origin) return false;
 try {const expected=new URL(process.env.NEXT_PUBLIC_SITE_URL||req.url);return new URL(origin).origin===expected.origin;}catch{return false;}
}
export const safeEmail=(v:string)=>v.trim().toLowerCase();
export const isEmail=(v:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)&&v.length<=254;
export const secureCookieOptions={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax' as const,path:'/',maxAge:60*60*24*14};
