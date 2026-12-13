import '@/components/admin/control-center.css';
import Link from 'next/link';
import {AdminGate} from '@/components/admin/admin-gate';
import {SiteSettingsForm} from '@/components/admin/site-settings-form';
export default function SiteSettings(){return <AdminGate><main className="container inner-page be34-page"><Link href="/admin">← Admin dashboard</Link><div className="page-eyebrow">STORE CONTENT</div><h1>Website appearance and copy</h1><p className="page-intro">Update selected storefront text. The API saves it and the header and footer read it back.</p><SiteSettingsForm/></main></AdminGate>;}
