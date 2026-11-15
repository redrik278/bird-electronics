import '@/components/admin/control-center.css';
import {requireAdminPage} from '@/lib/admin/auth-v34';
import ControlCenter from '@/components/admin/control-center';
export const dynamic='force-dynamic';
export default async function Admin(){await requireAdminPage();return <div className="container inner-page"><ControlCenter/></div>;}
