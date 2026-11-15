import {NextRequest,NextResponse} from 'next/server';
import {db,databaseEnabled} from '@/lib/db';
import {safeEmail,isEmail,verifyPassword,newSessionToken,tokenHash,sameOrigin,SESSION_COOKIE,secureCookieOptions} from '@/lib/auth';import {allowLoginAttempt,clearLoginAttempts} from '@/lib/rate-limit';
export async function POST(req:NextRequest){if(!sameOrigin(req))return NextResponse.json({error:'Invalid origin'},{status:403});if(!databaseEnabled())return NextResponse.json({error:'Database connection required to sign in.'},{status:503});
 try{const body=await req.json();const email=safeEmail(String(body.email||'')),password=String(body.password||'');if(!isEmail(email))return NextResponse.json({error:'Invalid credentials'},{status:401});
 if(!await allowLoginAttempt(email))return NextResponse.json({error:'Too many attempts. Retry later.'},{status:429});
 const rows=await db()`SELECT id::text,password_hash,active,role FROM users WHERE email=${email} LIMIT 1`;
 if(!rows.length||!rows[0].active||!await verifyPassword(password,String(rows[0].password_hash)))return NextResponse.json({error:'Invalid credentials'},{status:401});
 await clearLoginAttempts(email);const token=newSessionToken();await db()`INSERT INTO sessions (user_id,token_hash,expires_at) VALUES (${String(rows[0].id)}::uuid,${tokenHash(token)},NOW()+INTERVAL '14 days')`;
 const res=NextResponse.json({ok:true,role:rows[0].role==='admin'?'admin':'customer'});res.cookies.set(SESSION_COOKIE,token,secureCookieOptions);return res;
 }catch(err){console.error('Login error',err instanceof Error?err.message:'unknown');return NextResponse.json({error:'Unable to sign in.'},{status:500});}
}
