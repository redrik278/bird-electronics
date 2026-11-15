import postgres from 'postgres';
let connection: ReturnType<typeof postgres>|undefined;
export const databaseEnabled=()=>Boolean(process.env.DATABASE_URL?.trim());
export function db():ReturnType<typeof postgres>{
 const url=process.env.DATABASE_URL;
 if(!url) throw new Error('Database not configured. Set DATABASE_URL in .env.local.');
 if(!connection) connection=postgres(url,{max:10,prepare:true,idle_timeout:20,connect_timeout:10});
 return connection;
}
