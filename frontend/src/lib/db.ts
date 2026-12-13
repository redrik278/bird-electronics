import postgres from 'postgres';
let connection: ReturnType<typeof postgres>|undefined;
export const databaseEnabled=()=>Boolean(process.env.DATABASE_URL?.trim());
export function db():ReturnType<typeof postgres>{
 const url=process.env.DATABASE_URL;
 if(!url) throw new Error('Database not configured. Set DATABASE_URL in .env.local.');
 if(!connection) connection=postgres(url,{max:Math.min(5,Math.max(1,Number(process.env.V15_DB_POOL_SIZE||2))),prepare:false,idle_timeout:20,connect_timeout:8,ssl:process.env.V15_DATABASE_SSL==='require'?'require':undefined});
 return connection;
}
