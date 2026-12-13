import {NextRequest,NextResponse} from 'next/server';
import {db,databaseEnabled} from '@/lib/db';
import {hashPassword,safeEmail,isEmail,newSessionToken,tokenHash,sameOrigin,SESSION_COOKIE,secureCookieOptions} from '@/lib/auth';
export async function POST(req:NextRequest){
 if(!sameOrigin(req))return NextResponse.json({error:'Invalid origin'},{status:403});
 if(!databaseEnabled())return NextResponse.json({error:'Registration is unavailable until PostgreSQL is configured.'},{status:503});
 try{const body=await req.json();const name=String(body.name||'').trim(),email=safeEmail(String(body.email||'')),password=String(body.password||'');
  if(name.length<2||name.length>100||!isEmail(email)||password.length<12||password.length>128)return NextResponse.json({error:'Check your name, email and password (12–128 characters).'},{status:400});
  const existing=await db()`SELECT id FROM users WHERE email=${email} LIMIT 1`;
  if(existing.length)return NextResponse.json({error:'An account with this email already exists.'},{status:409});
  const pw=await hashPassword(password);const token=newSessionToken();
  const created=await db().begin(async sql=>{const users=await sql`INSERT INTO users (full_name,email,password_hash,role) VALUES (${name},${email},${pw},'customer') RETURNING id::text`;const uid=String(users[0].id);await sql`INSERT INTO sessions (user_id,token_hash,expires_at) VALUES (${uid}::uuid,${tokenHash(token)},NOW()+INTERVAL '14 days')`;return uid;});
  const response=NextResponse.json({ok:true,userId:created},{status:201});response.cookies.set(SESSION_COOKIE,token,secureCookieOptions);return response;
 }catch(err){console.error('Register error',err instanceof Error?err.message:'unknown');return NextResponse.json({error:'Unable to create account.'},{status:500});}
}
