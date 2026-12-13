import type {NextRequest} from 'next/server';
import {brandAllowed} from './catalog-shared';import {sessionFor} from './auth';import {isUploadedProductPhoto} from './admin/v35-upload.mjs';
export async function isAdmin(req:NextRequest){const identity=await sessionFor(req);return identity?.role==='admin';}
export function validateProduct(b:Record<string,unknown>){
 const title=String(b.title||'').trim(),slug=String(b.slug||'').trim(),brand=String(b.brand||'').trim(),category=String(b.category||'').trim();const price=Number(b.price),stock=Number(b.stock),oldPrice=b.oldPrice==null?null:Number(b.oldPrice);
 if(title.length<3||title.length>200||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>180||brand.length<1||brand.length>100||category.length<2||category.length>50||!Number.isSafeInteger(price)||price<0||price>99999999||!Number.isSafeInteger(stock)||stock<0||stock>1000000||(oldPrice!==null&&(!Number.isSafeInteger(oldPrice)||oldPrice<0)))throw new Error('Invalid product fields. Check title, slug, brand, category, price and stock.');
 if(!brandAllowed(brand))throw new Error('Singer and RANGS products are excluded from Bird Electronics.');
 if(Boolean(b.active)&&price<=0)throw new Error('A published product must have a valid Bird Electronics selling price greater than zero.');
 const specs=b.specs&&typeof b.specs==='object'&&!Array.isArray(b.specs)?b.specs as Record<string,unknown>:{};
 if(Object.keys(specs).length>40||Object.entries(specs).some(([k,v])=>k.length>60||typeof v!=='string'||v.length>200))throw new Error('Invalid product specifications.');
 const image=String(b.image||'');if(image&&!isUploadedProductPhoto(image)&&(!image.startsWith('https://')||image.length>1000))throw new Error('Image must be an authorized HTTPS URL or Bird uploaded photo.');
 return {title,slug,brand,category,price,stock,oldPrice,specs:JSON.stringify(specs),short:String(b.short||'').slice(0,500),emoji:String(b.emoji||'📦').slice(0,8),accent:/^#[0-9a-f]{6}$/i.test(String(b.accent))?String(b.accent):'#e3edf2',image:image||null,featured:Boolean(b.featured),active:Boolean(b.active),badge:String(b.badge||'').slice(0,30)||null};
}
