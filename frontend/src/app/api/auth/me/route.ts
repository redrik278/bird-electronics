import {NextRequest,NextResponse} from 'next/server';import {sessionFor} from '@/lib/auth';import {databaseEnabled} from '@/lib/db';
export async function GET(req:NextRequest){try{return NextResponse.json({user:await sessionFor(req),database:databaseEnabled()},{headers:{'Cache-Control':'no-store'}});}catch{return NextResponse.json({user:null,database:true},{status:503});}}
