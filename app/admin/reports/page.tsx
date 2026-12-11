import Link from 'next/link';
import DailySalesChart from '@/features/staff/daily-sales-chart';
import StaffSidebar from '@/features/staff/staff-sidebar';
import {loadStaffReport} from '@/features/staff/actions';
import {reportRange} from '@/features/staff/report-range';
import {money, type ReportRow} from '@/lib/types';
import '../staff.css';
import './reports.css';

const sections = [
  {metric:'items',title:'Best-selling dishes',label:'Dish',quantity:'Items sold',amount:true},
  {metric:'categories',title:'Sales by category',label:'Category',quantity:'Items sold',amount:true},
  {metric:'hours',title:'Peak ordering hours',label:'Bangkok time',quantity:'Orders',amount:false},
  {metric:'tables',title:'Table usage',label:'Table',quantity:'Sessions started',amount:false},
  {metric:'requests',title:'Service requests',label:'Request and status',quantity:'Requests',amount:false}
] as const;

export default async function ReportsPage({searchParams}: {
  searchParams:Promise<{month?:string}>
}) {
  const range=reportRange((await searchParams).month);
  const report=await loadStaffReport(range);
  const sales=report.rows.filter(row=>row.metric==='sales');
  const monthLabel=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'Asia/Bangkok'})
    .format(new Date(range.from+'T00:00:00Z'));
  const exportQuery=new URLSearchParams({month:range.month});
  return <main className="staff-board report-board">
    <StaffSidebar role="admin" active="reports"/>
    <div className="kitchen-content">
      <header>Myint Myat Thu Restaurant</header>
      <h1>Reports</h1>
      <form className="report-filters">
        <label>Report month<input type="month" name="month" defaultValue={range.month}
          placeholder="YYYY-MM" pattern="[0-9]{4}-(0[1-9]|1[0-2])" required/></label>
        <button className="primary">Apply</button>
        <Link href={'/admin/reports/export?'+exportQuery}>Export CSV</Link>
      </form>
      {range.invalid && <p role="alert">Choose a valid month and year. Showing the current month.</p>}
      <section className="report-stats" aria-label="Summary">
        <div><span>Confirmed sales</span><strong>{money(report.sales)}</strong></div>
        <div><span>Submitted orders</span><strong>{report.orders}</strong></div>
        <div><span>Paid orders</span><strong>{report.paidOrders}</strong></div>
        <div><span>Average paid order</span><strong>{report.paidOrders ? money(Math.round(report.sales/report.paidOrders)) : '—'}</strong></div>
      </section>
      <section>
        <h2>Confirmed sales by day</h2>
        <p>{monthLabel} · Bangkok time</p>
        <DailySalesChart key={range.month} sales={sales} monthLabel={monthLabel}/>
        {report.sales===0 && <p>No confirmed sales this month.</p>}
      </section>
      <div className="report-details">
        {sections.map(section=><ReportTable key={section.metric} section={section}
          rows={report.rows.filter(row=>row.metric===section.metric)}/>)}
      </div>
    </div>
  </main>;
}

function ReportTable({section,rows}:{section:typeof sections[number];rows:ReportRow[]}) {
  const ranked=section.metric==='items'||section.metric==='hours';
  const ordered=ranked ? [...rows].sort((a,b)=>(b.count??0)-(a.count??0)) : rows;
  return <section><h2>{section.title}</h2>
    {ordered.length ? <table><thead><tr><th scope="col">{section.label}</th><th scope="col">{section.quantity}</th>
      {section.amount && <th scope="col">Sales</th>}</tr></thead>
      <tbody>{ordered.map(row=><tr key={row.label}><th scope="row">{row.label}</th><td>{row.count}</td>
        {section.amount && <td>{money(row.amount??0)}</td>}</tr>)}</tbody>
    </table> : <p>No activity in this range.</p>}
  </section>;
}
