import Link from 'next/link';
import {loadStaffOverview} from '@/features/staff/actions';
import StaffAutoRefresh from '@/features/staff/staff-auto-refresh';
import StaffSidebar from '@/features/staff/staff-sidebar';
import {DiningRoom} from '@/features/staff/dining-room';
import {money} from '@/lib/types';
import './staff.css';
import './tables/tables.css';
import './overview.css';

export default async function OverviewPage() {
  const overview=await loadStaffOverview();
  const tables=overview.tables;
  const date=new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'Asia/Bangkok'})
    .format(new Date(overview.date+'T00:00:00Z'));

  return <main className="staff-board floor-board overview-board">
    <StaffAutoRefresh />
    <StaffSidebar role={overview.role} active="overview"/>
    <div className="kitchen-content">
      <header>Myint Myat Thu Restaurant<span>{date}</span></header>
      <div className="floor-heading"><h1>Overview</h1></div>
      <p>Today’s service at a glance.</p>
      <section className="floor-grid overview-summary" aria-label="Service summary">
        {overview.sales!==undefined && <Link className="floor-stat overview-sales" href={'/admin/reports?month='+overview.date.slice(0,7)}>
          <small>Confirmed sales today</small><strong>{money(overview.sales)}</strong>
        </Link>}
        {tables && <Link className="floor-stat" href="/admin/tables">
          <small>Occupied tables</small><strong>{tables.filter(table=>table.opened).length} / {tables.length}</strong>
        </Link>}
        <Link className="floor-stat" href={overview.role==='kitchen'?'/admin/kitchen':'/admin/tables?view=orders'}>
          <small>Active orders</small><strong>{overview.activeOrders}</strong>
        </Link>
        {overview.pendingRequests!==undefined && <Link className="floor-stat" href="/admin/requests">
          <small>Pending requests</small><strong>{overview.pendingRequests}</strong>
        </Link>}
      </section>
      {tables && <DiningRoom tables={tables} showActiveOrders/>}
      <Link className="primary overview-kitchen" href="/admin/kitchen">Open kitchen queue</Link>
    </div>
  </main>;
}
