// Lazy, server-only connection. No DB access or dependency initialization during preflight audits.
let client;
export async function getDb(){
 const url=process.env.DATABASE_URL;
 if(!url)throw new Error('PostgreSQL is not configured');
 if(!client){
  const {default:postgres}=await import('postgres');
  client=postgres(url,{max:Math.min(15,Math.max(1,Number(process.env.V15_DB_POOL_SIZE||5))),idle_timeout:20,connect_timeout:8,prepare:false,ssl:process.env.V15_DATABASE_SSL==='require'?'require':undefined});
 }
 return client;
}
export async function closeDb(){if(client){await client.end({timeout:3});client=undefined;}}
