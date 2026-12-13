'use client';
import Link from 'next/link';
import {AdminGate} from '@/components/admin/admin-gate';
import {AdminConsole} from '@/components/admin-console';

export default function ProductsPage(){
  return <AdminGate><div className="container inner-page"><Link href="/admin">← Admin dashboard</Link><h1>Products</h1><AdminConsole/></div></AdminGate>;
}
