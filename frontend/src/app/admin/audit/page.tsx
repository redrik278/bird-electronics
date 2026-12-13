import Link from 'next/link';
import {requireAdminPage} from '@/lib/admin/auth-v34';
import {recentActions} from '@/lib/admin/v37-data';
import '@/components/admin/control-center.css';
export const dynamic='force-dynamic';
export default async function AuditTrail(){await requireAdminPage();const actions=await recentActions(120);
 return <main className="container inner-page be34-page"><Link href="/admin">← Admin dashboard</Link><div className="page-eyebrow">SECURITY & ACCOUNTABILITY</div><h1>Administration audit trail</h1><p className="page-intro">Recent verified-checkout changes recorded by the system. This log is read-only; never edit audit records to resolve a dispute.</p><div className="be34-table-scroll"><table><thead><tr><th>When</th><th>Action</th><th>Actor</th><th>Subject</th><th>Summary</th></tr></thead><tbody>{actions.map(a=><tr key={String(a.audit_id)}><td>{new Date(a.created_at).toLocaleString('en-BD')}</td><td>{String(a.action)}</td><td>{String(a.actor).slice(0,50)}</td><td>{/^[a-f\d]{8}-/i.test(String(a.subject))?<Link href={'/admin/orders/'+String(a.subject)}>{String(a.subject).slice(0,8)}</Link>:String(a.subject).slice(0,28)}</td><td><span className="be34-item-summary">{summarize(a.detail)}</span></td></tr>)}</tbody></table>{!actions.length&&<p className="be34-empty">No audit events yet.</p>}</div></main>;
}
function summarize(detail:unknown){if(!detail||typeof detail!=='object'||Array.isArray(detail))return '—';return Object.entries(detail as Record<string,unknown>).filter(([k])=>/^(reason|method|from|to|amount|ledgerChecked|providerLedgerChecked|stockReleased|imageChanged|rightsConfirmed|courierRef|sections)$/i.test(k)).map(([k,v])=>`${k}: ${typeof v==='object'?'[details]':String(v)}`).join(' · ').slice(0,240)||'Recorded';}
