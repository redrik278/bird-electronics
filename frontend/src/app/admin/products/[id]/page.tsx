import Link from 'next/link';
import {requireAdminPage} from '@/lib/admin/auth-v34';
import {FullProductEditor} from '@/components/admin/full-product-editor';
export const dynamic='force-dynamic';
export default async function AdminProductEditor({params}:{params:Promise<{id:string}>}){
 await requireAdminPage();
 const {id}=await params;
 return <main className="container inner-page be36-admin-page">
  <div className="page-eyebrow">VERIFIED CHECKOUT CATALOG · FULL EDITOR</div>
  <p><Link href="/admin/verified-inventory">← Back to product list</Link> · <Link href="/admin/media">Image library</Link></p>
  <h1>Manage product details</h1>
  <p className="page-intro">Edit product identity, descriptions, specifications, images, SEO, pricing, stock and publication in one place. Changes to the real checkout catalog are audited.</p>
  <FullProductEditor id={id}/>
 </main>;
}
