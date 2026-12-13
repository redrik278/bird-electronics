import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import {db,databaseEnabled} from '@/lib/db';
import {SESSION_COOKIE,tokenHash} from '@/lib/auth';
import {VerifiedInventoryConsole} from '@/components/verified-inventory-console';

export const dynamic = 'force-dynamic';

export default async function VerifiedInventoryPage() {
  if (!databaseEnabled()) return <div className="container inner-page"><h1>Verified inventory</h1><p>Configure PostgreSQL first.</p></div>;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) redirect('/login');
  const rows = await db()`SELECT u.role FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=${tokenHash(token)} AND s.expires_at>NOW() AND u.active=TRUE LIMIT 1`;
  if (rows[0]?.role!=='admin') redirect('/account');
  return <main className="container inner-page">
    <p><Link href="/admin">← Back to admin dashboard</Link></p>
    <div className="page-eyebrow">MERCHANT INVENTORY</div>
    <h1>Verified checkout inventory</h1>
    <p className="page-intro">Manage prices and sellable quantities used by the v15 checkout. Research prices are drafts until you verify stock, supplier, warranty and image rights.</p>
    <VerifiedInventoryConsole/>
  </main>;
}
