import {getDb,closeDb} from '../../src/lib/v15/db.mjs';
const u=new URL(process.env.DATABASE_URL||'');
if(u.hostname!=='127.0.0.1'||u.port!=='5433'||u.pathname!=='/bird_electronics'||u.username!=='bird_app')throw Error('Refusing database migration: local Bird database identity mismatch.');
const db=await getDb();
try{
 const [who]=await db`SELECT current_database() AS name,current_user AS user_name`;
 if(who.name!=='bird_electronics'||who.user_name!=='bird_app')throw Error('Database identity mismatch.');
 await db`ALTER TABLE v15_products
   ADD COLUMN IF NOT EXISTS short_description TEXT NOT NULL DEFAULT '',
   ADD COLUMN IF NOT EXISTS full_description TEXT NOT NULL DEFAULT '',
   ADD COLUMN IF NOT EXISTS specifications JSONB NOT NULL DEFAULT '{}'::jsonb,
   ADD COLUMN IF NOT EXISTS gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb,
   ADD COLUMN IF NOT EXISTS compare_at_bdt INTEGER,
   ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE,
   ADD COLUMN IF NOT EXISTS badge TEXT NOT NULL DEFAULT '',
   ADD COLUMN IF NOT EXISTS seo_title TEXT NOT NULL DEFAULT '',
   ADD COLUMN IF NOT EXISTS seo_description TEXT NOT NULL DEFAULT '',
   ADD COLUMN IF NOT EXISTS warranty_details TEXT NOT NULL DEFAULT '',
   ADD COLUMN IF NOT EXISTS delivery_notes TEXT NOT NULL DEFAULT ''`;
 console.log('v36 full product detail fields ready (additive migration only, no product rows edited).');
}finally{await closeDb();}
