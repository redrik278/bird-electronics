import '@/components/admin/control-center.css';
import Link from 'next/link';
import {requireAdminPage} from '@/lib/admin/auth-v34';
import {SiteSettingsForm} from '@/components/admin/site-settings-form';
export const dynamic='force-dynamic';
export default async function SiteSettings(){await requireAdminPage();return <main className="container inner-page be34-page"><Link href="/admin">← Admin dashboard</Link><div className="page-eyebrow">STORE CONTENT</div><h1>Website appearance & copy</h1><p className="page-intro">Update selected storefront text without editing code. Changes are saved to PostgreSQL and displayed in the header and footer after refresh. Images, colors, logos and page layouts are unchanged.</p><SiteSettingsForm/></main>;}
