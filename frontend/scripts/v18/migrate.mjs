import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
import {requireConfirmation} from '../v15/_shared.mjs';
try{
 requireConfirmation();
 const db=await getDb();
 const here=path.dirname(fileURLToPath(import.meta.url));
 const statements=fs.readFileSync(path.join(here,'schema.sql'),'utf8').split(';').map(s=>s.trim()).filter(Boolean);
 await db.begin(async tx=>{for(const q of statements)await tx.unsafe(q)});
 console.log('Bird v18 migration applied. Existing orders and records preserved.');
}catch(e){console.error('V18 migration failed:',e.message);process.exitCode=1;}finally{await closeDb();}
