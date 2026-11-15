import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
export const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
try{if(typeof process.loadEnvFile==='function'&&fs.existsSync(path.join(project,'.env.local')))process.loadEnvFile(path.join(project,'.env.local'));}catch{/* secrets are never logged */}
export function readCatalog(){const p=path.join(project,'research','catalog','discovered-products.json');if(!fs.existsSync(p))throw new Error('Research catalog missing: '+p);const records=JSON.parse(fs.readFileSync(p,'utf8'));if(!Array.isArray(records))throw new Error('Catalog index must be an array');return records;}
export function safeWrite(rel,data){const p=path.join(project,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(data,null,2)+'\n',{encoding:'utf8',flag:'w'});return p;}
export function arg(name){const index=process.argv.indexOf('--'+name);return index<0?undefined:process.argv[index+1];}
export function yes(){return process.argv.includes('--yes');}
export function requireConfirmation(){if(!yes())throw new Error('Explicit --yes required for database changes');}
