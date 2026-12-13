import Link from 'next/link';
import '@/components/admin/control-center.css';
import {AdminGate} from '@/components/admin/admin-gate';
import {MediaConsole} from '@/components/admin/media-console';
export default function Media(){return <AdminGate><main className="container inner-page be34-page"><Link href="/admin">← Admin dashboard</Link><div className="page-eyebrow">PRODUCT PHOTOGRAPHY</div><h1>Manage product images</h1><p className="page-intro">Upload a JPEG, PNG, or WebP to Cloudflare R2, or paste an HTTPS image address you are allowed to use. Saving the photo records that confirmation.</p><MediaConsole/></main></AdminGate>;}
