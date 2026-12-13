import {getDb} from '../../../../lib/v15/db.mjs';
import {noStore} from '../../../../lib/v15/security.mjs';

export async function GET(request){
 try{
  const url=new URL(request.url);const page=Math.min(100,Math.max(1,Number.parseInt(url.searchParams.get('page')||'1',10)||1));
  const limit=20;const offset=(page-1)*limit;
  const db=await getDb();
  const rows=await db`SELECT id,title,brand,model,category,price_bdt,image_url FROM v15_products WHERE active=TRUE AND stock_available>0 AND image_rights_verified AND warranty_verified AND supplier_verified ORDER BY brand,title LIMIT ${limit} OFFSET ${offset}`;
  return noStore({products:rows,page,limit,source:'verified Bird Electronics inventory'});
 }catch{return noStore({products:[],status:'not_ready'},503);}
}
