import type {ReactNode} from 'react';
import {AdminSessionToolbar} from '@/components/admin/admin-session-toolbar';
import {AdminNavigation} from '@/components/admin/admin-navigation';
import '@/components/admin/admin-session-toolbar.css';
// Keep the existing admin sign-out and per-page server role verification intact.
export default function AdminLayout({children}:{children:ReactNode}){return <><AdminSessionToolbar/><AdminNavigation/>{children}</>;}
