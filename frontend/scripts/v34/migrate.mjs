import {getDb,closeDb} from '../../src/lib/v15/db.mjs';

const u=new URL(process.env.DATABASE_URL||'');
if(u.hostname!=='127.0.0.1'||u.port!=='5433'||u.pathname!=='/bird_electronics'||u.username!=='bird_app'){
  throw new Error('Refusing migration: dedicated Bird database identity does not match.');
}
const db=await getDb();
try{
  const [identity]=await db`SELECT current_database() AS db_name,current_user AS role_name`;
  if(identity.db_name!=='bird_electronics'||identity.role_name!=='bird_app')throw new Error('Database identity mismatch');
  await db`CREATE TABLE IF NOT EXISTS v34_storefront_settings (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id=1),
    presentation JSONB NOT NULL,
    updated_by TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  console.log('Bird v34 additive settings schema ready; existing store and order data untouched.');
}finally{await closeDb();}
