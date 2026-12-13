'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import '@/components/admin/control-center.css';
import {AdminGate} from '@/components/admin/admin-gate';
import {apiFetch} from '@/lib/api-client';

type Customer={id:string;name:string;email:string;created_at:string|null};

function Customers(){
  const [rows,setRows]=useState<Customer[]>([]);
  useEffect(()=>{apiFetch('/api/admin/customers').then(response=>response.json()).then(body=>setRows(body.customers||[])).catch(()=>setRows([]));},[]);
  return <main className="container inner-page be34-page"><Link href="/admin">← Admin dashboard</Link><h1>Customers</h1>
    <div className="be34-table-scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Joined</th></tr></thead><tbody>
      {rows.map(row=><tr key={row.id}><td>{row.name}</td><td>{row.email}</td><td>{row.created_at?new Date(row.created_at).toLocaleDateString('en-BD'):''}</td></tr>)}
    </tbody></table>{rows.length===0&&<p>No customer accounts yet.</p>}</div>
  </main>;
}

export default function CustomersPage(){return <AdminGate><Customers/></AdminGate>;}
