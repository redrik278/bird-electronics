import {NextRequest,NextResponse} from 'next/server';
import {sessionFor,sameOrigin} from '@/lib/auth';
import {db} from '@/lib/db';
import {isUploadedProductPhoto} from '@/lib/admin/v35-upload.mjs';
const headers={'Cache-Control':'private, no-store'};
const respond=(error:string,status:number)=>NextResponse.json({error},{status,headers});
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(!sameOrigin(req))return respond('Invalid origin',403);
 const admin=await sessionFor(req);if(admin?.role!=='admin')return respond('Forbidden',403);
 const {id}=await params;if(!/^[a-f0-9]{32}$/i.test(id))return respond('Invalid product',400);
 const raw=await req.text();if(raw.length>2500)return respond('Request too large',413);
 let imageUrl:string,confirmation:boolean,version:string;
 try{const input=JSON.parse(raw);imageUrl=String(input.imageUrl||'').trim();confirmation=input.rightsConfirmed===true;version=String(input.expectedVersion||'');}catch{return respond('Invalid JSON',400);}
 if(!confirmation)return respond('You must confirm the right to use this particular photo.',400);
 if(!isUploadedProductPhoto(imageUrl)){try{
  const url=new URL(imageUrl);
  if(url.protocol!=='https:'||url.username||url.password||imageUrl.length>1200||url.hostname==='localhost'||url.hostname.endsWith('.local')||!url.hostname.includes('.')||url.port)return respond('Use a valid public HTTPS image URL',400);
 }catch{return respond('Use a valid public HTTPS image URL or uploaded image',400);}}
 if(!version)return respond('Reload product before saving image',409);
 try{
  const sql=db();const result=await sql.begin(async tx=>{
   const [p]=await tx`SELECT id,image_url,updated_at::text AS version FROM v15_products WHERE id=${id} FOR UPDATE`;
   if(!p)return {status:404,error:'Product not found'};
   if(p.version!==version)return {status:409,error:'Product was updated elsewhere. Reload first.'};
   const [saved]=await tx`UPDATE v15_products SET image_url=${imageUrl},image_rights_verified=TRUE,updated_at=NOW() WHERE id=${id} RETURNING updated_at::text AS version`;
   await tx`INSERT INTO v15_audit(actor,action,subject,detail) VALUES(${admin.id},'admin-product-photo-updated',${id},${JSON.stringify({previousImage:p.image_url,newImage:imageUrl,rightsConfirmed:true})}::jsonb)`;
   return {status:200,version:saved.version};
  });
  if(result.status!==200)return respond('error' in result && typeof result.error==='string' ? result.error : 'Product update failed',result.status);
  return NextResponse.json({ok:true,version:'version' in result?result.version:null},{headers});
 }catch{return respond('Could not save product image',503);}
}
