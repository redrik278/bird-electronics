import fs from 'node:fs';import {fileURLToPath} from 'node:url';import path from 'node:path';
import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
import {requireConfirmation} from './_shared.mjs';
try{
 requireConfirmation();const sql=await getDb();
 const schema=fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)),'schema.sql'),'utf8');
 // Schema is package-owned and reviewed; a single transaction means partial migrations roll back.
 await sql.begin(async tx=>{for(const statement of schema.split(';').map(s=>s.trim()).filter(Boolean)){await tx.unsafe(statement);}});
 console.log('V15 additive PostgreSQL tables applied. Existing tables not modified.');
}catch(e){console.error('V15 migration:',e.message);process.exitCode=1;}finally{await closeDb();}
