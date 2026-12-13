import {NextRequest,NextResponse} from 'next/server';import {confirmPayment} from '@/lib/payment-confirm';
async function process(req:NextRequest,form:URLSearchParams){let status='not-confirmed';try{const val=form.get('val_id')||'',tran=form.get('tran_id')||'';if(val&&tran)status=await confirmPayment(val,tran);}catch{status='verification-unavailable';}return NextResponse.redirect(new URL('/account?payment='+encodeURIComponent(status),req.url),{status:303});}
export async function POST(req:NextRequest){const body=await req.formData();const fields=new URLSearchParams();body.forEach((v,k)=>fields.append(k,String(v)));return process(req,fields);}
export async function GET(req:NextRequest){return process(req,req.nextUrl.searchParams);}
