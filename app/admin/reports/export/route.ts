import {loadStaffReport} from '@/features/staff/actions';
import {reportRange} from '@/features/staff/report-range';

function cell(value:string|number|null) {
  if (typeof value!=='string') return value ?? '';
  const safe=/^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? "'"+value : value;
  return '"'+safe.replaceAll('"','""')+'"';
}

export async function GET(request:Request) {
  const query=new URL(request.url).searchParams;
  const range=reportRange(query.get('month')??undefined);
  if (range.invalid) return new Response('Invalid report month',{status:400});
  const report=await loadStaffReport(range);
  const rows=[
    ['Metric','Label','Count','Amount (THB)'],
    ['summary','Confirmed sales',null,report.sales/100],
    ['summary','Submitted orders',report.orders,null],
    ['summary','Paid orders',report.paidOrders,null],
    ['summary','Average paid order',null,report.paidOrders ? Math.round(report.sales/report.paidOrders)/100 : null],
    ...report.rows.map(row=>[row.metric,row.label,row.count,row.amount===null?null:row.amount/100])
  ];
  return new Response('\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n'),{headers:{
    'Content-Type':'text/csv; charset=utf-8',
    'Content-Disposition':'attachment; filename="mmt-report-'+range.month+'.csv"',
    'Cache-Control':'private, no-store'
  }});
}
