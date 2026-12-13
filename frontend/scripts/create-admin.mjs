import postgres from 'postgres';import {randomBytes,scrypt as scryptCallback} from 'node:crypto';import {promisify} from 'node:util';
const scrypt=promisify(scryptCallback);const url=process.env.DATABASE_URL,email=process.env.ADMIN_EMAIL?.trim().toLowerCase(),password=process.env.ADMIN_PASSWORD,name=process.env.ADMIN_NAME||'Bird Administrator';
if(!url||!email||!password||process.env.ADMIN_BOOTSTRAP!=='YES'){console.error('Set DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD (non-empty) and ADMIN_BOOTSTRAP=YES in your current PowerShell environment.');process.exit(1);}
const sql=postgres(url,{max:1});try{
 const exists=await sql`SELECT id FROM users WHERE email=${email}`;if(exists.length){console.error('User already exists. Not promoting or changing an existing account automatically.');process.exitCode=2;}
 else{const salt=randomBytes(16).toString('hex'),hash=(await scrypt(password,salt,64)).toString('hex');await sql`INSERT INTO users(full_name,email,password_hash,role) VALUES(${name},${email},${salt+':'+hash},'admin')`;console.log('Admin account created. Use /login. Keep credentials private.');}
}catch(e){console.error('Could not create admin:',e instanceof Error?e.message:'error');process.exitCode=1;}finally{await sql.end();}
