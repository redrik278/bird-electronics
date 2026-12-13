import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {db,databaseEnabled} from '@/lib/db';
import {SESSION_COOKIE,tokenHash} from '@/lib/auth';

export async function requireAdminPage(){
  if(!databaseEnabled())redirect('/login');
  const token=(await cookies()).get(SESSION_COOKIE)?.value;
  if(!token)redirect('/login');
  const users=await db()`SELECT u.id::text AS id,u.email FROM sessions s JOIN users u ON u.id=s.user_id
     WHERE s.token_hash=${tokenHash(token)} AND s.expires_at>NOW()
     AND u.active=TRUE AND u.role='admin' LIMIT 1`;
  if(!users[0])redirect('/account');
  return users[0] as {id:string;email:string};
}
