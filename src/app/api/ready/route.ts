import {NextResponse} from 'next/server';import {db,databaseEnabled} from '@/lib/db';
export async function GET(){if(!databaseEnabled())return NextResponse.json({ready:false,database:'not-configured'},{status:503});try{await db()`SELECT 1`;return NextResponse.json({ready:true});}catch{return NextResponse.json({ready:false,database:'unavailable'},{status:503});}}
