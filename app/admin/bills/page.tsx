import Link from 'next/link';
import {z} from 'zod';
import {notFound} from 'next/navigation';
import {loadBillHistory} from '@/features/staff/actions';
import StaffSidebar from '@/features/staff/staff-sidebar';
import {Receipt} from '@/features/staff/table-billing';
import {money} from '@/lib/types';
import '../staff.css';
import '../tables/tables.css';
import './bills.css';

const pageSize=25;
const base='/admin/bills';
const dateTime=new Intl.DateTimeFormat('en-GB',{
  timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'
});

function positiveInteger(value:string|undefined,max=Number.MAX_SAFE_INTEGER) {
  if (!value || !/^[0-9]+$/.test(value)) return 0;
  const number=Number(value);
  return Number.isSafeInteger(number)&&number<=max ? number : 0;
}

export default async function BillHistoryPage({searchParams}: {
  searchParams:Promise<{bill?:string;order?:string;page?:string;table?:string;from?:string;to?:string;method?:string}>
}) {
  const query=await searchParams;
  const billNumber=positiveInteger(query.bill,2147483647);
  const order=positiveInteger(query.order);
  const table=positiveInteger(query.table,2147483647);
  const from=query.from??'';
  const to=query.to??'';
  const method=query.method??'';
  const invalidDate=[from,to].some(date=>date && (date.startsWith('0000')||!z.iso.date().safeParse(date).success))
    || (!!from && !!to && from>to);
  const invalidFilter=!!((query.order&&!order)||(query.table&&!table)||invalidDate||!['','Cash','Scan'].includes(method));
  const page=positiveInteger(query.page,Math.floor(2147483647/pageSize))||1;
  const filters=billNumber||invalidFilter ? {order:0,table:0,from:'',to:'',method:''} : {order,table,from,to,method};
  const {role,bills}=await loadBillHistory({bill:billNumber,offset:billNumber?0:(page-1)*pageSize,...filters});
  const selected=billNumber?bills[0]:undefined;
  if(query.bill && !selected?.items) notFound();

  function historyUrl(pageNumber:number,receipt?:number) {
    const params=new URLSearchParams();
    for (const [key,value] of Object.entries({order,table,from,to,method})) {
      if (value) params.set(key,String(value));
    }
    if(pageNumber>1) params.set('page',String(pageNumber));
    if(receipt) params.set('bill',String(receipt));
    return params.size ? base+'?'+params : base;
  }

  return <main className="staff-board floor-board bill-history">
    <StaffSidebar role={role} active="bills"/>
    <div className="kitchen-content">
      <header>Myint Myat Thu Restaurant</header>
      <div className="floor-heading"><h1>{selected?'Bill preview':'Bill history'}</h1></div>
      {selected?.items ? <>
        <p className="history-order-links">Orders {selected.orders.map(number=>'#'+number).join(', ')}</p>
        <Receipt table={selected.table} bill={{...selected,items:selected.items}}
          returnHref={historyUrl(page)} returnLabel="Back to bill history"/>
      </> : <>
        <p>Combined table bills</p>
        <form className="history-filter" action={base}>
          <label>Find by order number<input name="order" type="text" inputMode="numeric" pattern="[0-9]+" defaultValue={query.order}/></label>
          <label>From issue date<input type="date" name="from" defaultValue={from}/></label>
          <label>To issue date<input type="date" name="to" defaultValue={to}/></label>
          <label>Table number<input type="number" name="table" min="1" max="2147483647" defaultValue={query.table}/></label>
          <label>Payment method<select name="method" defaultValue={method}>
            <option value="">All methods</option><option>Cash</option><option>Scan</option>
          </select></label>
          <button className="primary">Apply filters</button>
          {(query.order||from||to||query.table||method) && <Link href={base}>Clear filters</Link>}
        </form>
        {invalidFilter ? <p role="alert">{invalidDate ? 'Enter valid dates with the start date on or before the end date.' : 'Check the order number, table number and payment method.'}</p> : bills.length ? <>
          <div className="floor-scroll"><table><thead><tr>
            {['Bill','Table','Issued','Total','Payment'].map(title=><th scope="col" key={title}>{title}</th>)}
          </tr></thead><tbody>{bills.slice(0,pageSize).map(bill=><tr key={bill.number}>
            <th scope="row"><Link href={historyUrl(page,bill.number)}>Bill #{bill.number}</Link></th>
            <td>Table {String(bill.table).padStart(2,'0')}<small>{bill.closedAt?'Closed session':'Open session'}</small></td>
            <td>{dateTime.format(new Date(bill.time))}</td>
            <td>{money(bill.total)}</td><td>{bill.status}{bill.status==='Paid' && bill.paymentMethod && <small>Paid by {bill.paymentMethod}</small>}</td>
          </tr>)}</tbody></table></div>
        </> : <p>No combined bills match these filters.</p>}
        {!invalidFilter && (page>1||bills.length>pageSize) && <nav className="history-pagination" aria-label="Bill history pages">
          {page>1 && <Link href={historyUrl(page-1)}>Previous</Link>}
          {bills.length>pageSize && <Link href={historyUrl(page+1)}>Next</Link>}
        </nav>}
      </>}
    </div>
  </main>;
}
