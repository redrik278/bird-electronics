import crypto from 'node:crypto';
export function sha256(value){return crypto.createHash('sha256').update(String(value)).digest('hex');}
export function safeEq(a,b){const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y);}
export function requireSameOrigin(request){
 const origin=request.headers.get('origin');
 const configured=process.env.V15_PUBLIC_URL;
 const expected=configured?.replace(/\/$/,'')||(process.env.NODE_ENV==='production'?null:'http://localhost:3000');
 if(!expected||!origin||origin!==expected)throw new Error('Origin rejected');
 if(request.headers.get('x-bird-checkout')!=='v15')throw new Error('Checkout header missing');
}
export async function readSmallText(request,limit=18_000){
 const length=Number(request.headers.get('content-length')||0);
 if(length>limit)throw new Error('Request too large');
 if(!request.body)throw new Error('Missing request body');
 const reader=request.body.getReader();let count=0;const parts=[];
 try{
  while(true){const {value,done}=await reader.read();if(done)break;count+=value.byteLength;if(count>limit){await reader.cancel();throw new Error('Request too large');}parts.push(value);}
 }finally{reader.releaseLock();}
 const raw=Buffer.concat(parts.map(x=>Buffer.from(x)));
 return raw.toString('utf8');
}
export async function readSmallJson(request,limit=18_000){return JSON.parse(await readSmallText(request,limit));}
export function noStore(body,status=200){return Response.json(body,{status,headers:{'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff'}});}
export function secretHash(value){const salt=process.env.V15_HASH_SECRET;if(!salt||salt.length<32)throw new Error('V15_HASH_SECRET must be configured');return sha256(`${salt}:${value}`);}
