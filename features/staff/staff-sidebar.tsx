import Link from 'next/link';
import {signOut} from './actions';
import type {Kitchen} from '@/lib/types';

export default function StaffSidebar({role,active}:{role:Kitchen['role'];active:'kitchen'|'requests'|'tables'|'menu'|'reports'|'overview'|'bills'}){
  return <aside><strong>MMT</strong><p>Restaurant workspace</p>
    <nav className="staff-links" aria-label="Staff pages">
      <Link href="/admin" aria-current={active==='overview'?'page':undefined}>Overview</Link>
      <Link href="/admin/kitchen" aria-current={active==='kitchen'?'page':undefined}>Kitchen queue</Link>
      {role!=='kitchen'&&<Link href="/admin/tables" aria-current={active==='tables'?'page':undefined}>Tables</Link>}
      {role!=='kitchen'&&<Link href="/admin/requests" aria-current={active==='requests'?'page':undefined}>Requests</Link>}
      {role!=='kitchen'&&<Link href="/admin/bills" aria-current={active==='bills'?'page':undefined}>Bill history</Link>}
      {role==='admin'&&<Link href="/admin/menu" aria-current={active==='menu'?'page':undefined}>Menu management</Link>}
      {role==='admin'&&<Link href="/admin/reports" aria-current={active==='reports'?'page':undefined}>Reports</Link>}
    </nav>
    <div className="staff-account"><small>{{admin:'Administrator',kitchen:'Kitchen staff',waiter:'Waiter'}[role]}</small>
      <form action={signOut}><button>Sign out</button></form></div></aside>;
}
