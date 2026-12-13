import {NextRequest,NextResponse} from 'next/server';
import {revalidatePath} from 'next/cache';
import {sessionFor,sameOrigin} from '@/lib/auth';
import {db} from '@/lib/db';
import {validProductId,validateV36Product} from '@/lib/admin/v36-product.mjs';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store, max-age=0'};
const error=(text:string,status:number)=>NextResponse.json({error:text},{status,headers});
const findQuery=(sql:ReturnType<typeof db>,id:string)=>sql`SELECT id,research_key,brand,model,title,category,
  price_bdt,compare_at_bdt,stock_available,active,supplier_verified,warranty_verified,image_rights_verified,
  image_url,short_description,full_description,specifications,gallery_images,featured,badge,
  seo_title,seo_description,warranty_details,delivery_notes,
  verified_at,updated_at::text AS version
  FROM v15_products WHERE id=${id}`;

export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 try{
  const actor=await sessionFor(req);if(actor?.role!=='admin')return error('Administrator sign-in required',403);
  const {id}=await params;if(!validProductId(id))return error('Invalid product ID',400);
  const rows=await findQuery(db(),id);
  if(!rows[0])return error('Product not found',404);
  return NextResponse.json({product:rows[0]},{headers});
 }catch{return error('Could not load product details. Verify the v36 database migration completed.',503);}
}

export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(!sameOrigin(req))return error('Invalid request origin',403);
 let actor:Awaited<ReturnType<typeof sessionFor>>;
 try{actor=await sessionFor(req);}catch{return error('Authentication temporarily unavailable',503);}
 if(actor?.role!=='admin')return error('Administrator sign-in required',403);
 const {id}=await params;if(!validProductId(id))return error('Invalid product ID',400);
 let input:Record<string,unknown>;
 try{
  const raw=await req.text();if(raw.length>45000)return error('Product update is too large',413);
  input=JSON.parse(raw) as Record<string,unknown>;
 }catch{return error('Invalid product update JSON',400);}
 try{
  const sql=db();
  const outcome=await sql.begin(async tx=>{
   const rows=await tx`SELECT id,research_key,brand,model,title,category,
     price_bdt,compare_at_bdt,stock_available,active,supplier_verified,warranty_verified,image_rights_verified,
     image_url,short_description,full_description,specifications,gallery_images,featured,badge,
     seo_title,seo_description,warranty_details,delivery_notes,
     updated_at::text AS version FROM v15_products WHERE id=${id} FOR UPDATE`;
   const before=rows[0];
   if(!before)return {status:404,error:'Product not found'};
   let p:ReturnType<typeof validateV36Product>;
   try{p=validateV36Product(input,before);}catch(err){return {status:400,error:err instanceof Error?err.message:'Invalid product update'};}
   if(p.expectedVersion!==before.version)return {status:409,error:'This product was updated elsewhere. Reload and review the current details before saving.'};
   const saved=await tx`UPDATE v15_products SET
     title=${p.title}, brand=${p.brand}, model=${p.model}, category=${p.category},
     price_bdt=${p.priceBdt}, compare_at_bdt=${p.compareAtBdt}, stock_available=${p.availableStock},
     short_description=${p.shortDescription},full_description=${p.fullDescription},
     specifications=${JSON.stringify(p.specifications)}::jsonb,gallery_images=${JSON.stringify(p.galleryImages)}::jsonb,
     image_url=${p.imageUrl||null},badge=${p.badge},featured=${p.featured},
     seo_title=${p.seoTitle},seo_description=${p.seoDescription},
     warranty_details=${p.warrantyDetails},delivery_notes=${p.deliveryNotes},
     supplier_verified=${p.supplierVerified},warranty_verified=${p.warrantyVerified},
     image_rights_verified=${p.imageRightsVerified},active=${p.active},
     verified_at=CASE WHEN ${p.supplierVerified} AND ${p.warrantyVerified} AND ${p.imageRightsVerified}
       THEN COALESCE(verified_at,NOW()) ELSE NULL END,
     updated_at=NOW() WHERE id=${id}
     RETURNING id,updated_at::text AS version`;
   await tx`INSERT INTO v15_audit(actor,action,subject,detail)
      VALUES(${actor.id},'admin-v36-full-product-edit',${id},${JSON.stringify({
       from:{title:before.title,brand:before.brand,model:before.model,category:before.category,
        price:before.price_bdt,stock:before.stock_available,active:before.active,image:before.image_url},
       to:{title:p.title,brand:p.brand,model:p.model,category:p.category,price:p.priceBdt,
        stock:p.availableStock,active:p.active,image:p.imageUrl},
       imageChanged:p.imageChanged,rightsConfirmed:p.imageChanged?input.rightsConfirmed===true:null,
       sections:['identity','content','specifications','media','pricing','availability','verification','seo']
      })}::jsonb)`;
   return {status:200,version:saved[0].version,category:p.category};
  });
  if(outcome.status!==200)return error(typeof outcome.error==='string'?outcome.error:'Could not save product',outcome.status);
  revalidatePath('/');revalidatePath('/shop');revalidatePath('/category/'+outcome.category);
  return NextResponse.json({ok:true,version:outcome.version},{headers});
 }catch{return error('Save failed. No product changes were committed.',503);}
}
