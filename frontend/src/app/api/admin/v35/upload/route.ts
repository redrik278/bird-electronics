import {NextRequest, NextResponse} from 'next/server';
import {randomUUID} from 'node:crypto';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {getStore} from '@netlify/blobs';
import {sessionFor, sameOrigin} from '@/lib/auth';
import {detectUploadedImageType, IMAGE_MAX_BYTES} from '@/lib/admin/v35-upload.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = {'Cache-Control': 'private, no-store'};
function error(message:string,status:number){return NextResponse.json({error:message},{status,headers});}

export async function POST(request:NextRequest){
  if(!sameOrigin(request))return error('Invalid request origin',403);
  const admin=await sessionFor(request);
  if(admin?.role!=='admin')return error('Administrator sign-in required',403);
  const declared=Number(request.headers.get('content-length')||0);
  if(declared>IMAGE_MAX_BYTES+200000)return error('Image must be 8 MB or smaller',413);
  let data:FormData;
  try{data=await request.formData();}catch{return error('Invalid image upload',400);}
  const file=data.get('photo');
  if(!(file instanceof File)||file.size<24||file.size>IMAGE_MAX_BYTES)return error('Select a JPG, PNG or WebP image up to 8 MB',400);
  if(data.get('rightsConfirmed')!=='true')return error('Confirm you have permission to use this image',400);
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))return error('Only JPEG, PNG and WebP images are supported',415);
  const bytes=new Uint8Array(await file.arrayBuffer());
  const detected=detectUploadedImageType(bytes);
  if(!detected||detected.mime!==file.type)return error('Image file signature does not match the image type',415);
  const filename=`${randomUUID()}.${detected.extension}`;
  try {
    if (process.env.SITE_ID) {
      await getStore('bird-product-images').set(filename, file, {
        metadata: {contentType: detected.mime}
      });
    } else {
      const folder=path.join(process.cwd(),'public','uploads','bird-products');
      await mkdir(folder,{recursive:true});
      await writeFile(path.join(folder,filename),bytes,{flag:'wx',mode:0o644});
    }
  } catch {
    return error('Could not save product image',503);
  }
  return NextResponse.json({ok:true,url:`/uploads/bird-products/${filename}`,size:file.size},{status:201,headers});
}
