import Link from 'next/link';
import '@/components/admin/control-center.css';
import {requireAdminPage} from '@/lib/admin/auth-v34';
import {MediaConsole} from '@/components/admin/media-console';
export const dynamic='force-dynamic';
export default async function Media(){await requireAdminPage();return <main className="container inner-page be34-page"><Link href="/admin">← Admin dashboard</Link><div className="page-eyebrow">PRODUCT PHOTOGRAPHY</div><h1>Manage product images</h1><p className="page-intro">Search verified-inventory models and replace their image URLs with your licensed, original or supplier-authorized HTTPS images. The image-rights checkbox records your explicit confirmation, not an automatic copyright assessment. Changes are audited.</p><MediaConsole/></main>;}
