import {getDb} from '../../../../lib/v15/db.mjs';
import {noStore} from '../../../../lib/v15/security.mjs';

export async function GET(){
 try{
  if(process.env.V15_ENABLE_ORDERS!=='true')return noStore({ready:false,orders:'disabled'},503);
  const db=await getDb();const r=await db`SELECT to_regclass('public.v15_products') IS NOT NULL AS ready`;
  return noStore({ready:r[0].ready,orders:'configured'},r[0].ready?200:503);
 }catch{return noStore({ready:false},503);}
}
