import fs from 'node:fs/promises';
import path from 'node:path';
import postgres from 'postgres';
const url=process.env.DATABASE_URL;
if(!url){console.error('DATABASE_URL missing. Configure .env.local before database initialization.');process.exit(1);}
const sql=postgres(url,{max:1,connect_timeout:10});
try{
 const filename=path.resolve('database/001_init.sql');
 const script=await fs.readFile(filename,'utf8');
 // The bundled migration consists only of ordinary SQL statements; split at
 // statement-ending semicolons (not suitable for arbitrary PL/pgSQL imports).
 const statements=script.split(/;\s*(?:\r?\n|$)/).map(x=>x.trim()).filter(Boolean);
 await sql.begin(async tx=>{for(const statement of statements)await tx.unsafe(statement);});
 console.log(`Database initialized (${statements.length} statements). No fake products were inserted.`);
}catch(e){console.error('Database initialization failed:',e instanceof Error?e.message:String(e));process.exitCode=1;}finally{await sql.end();}
