'use client';
import '@/components/admin/control-center.css';
import {AdminGate} from '@/components/admin/admin-gate';
import ControlCenter from '@/components/admin/control-center';

export default function Admin(){
  return <AdminGate><div className="container inner-page"><ControlCenter/></div></AdminGate>;
}
