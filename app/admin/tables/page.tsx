import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import {DiningRoom,ordersFor} from '@/features/staff/dining-room';
import ActiveOrders from '@/features/staff/active-orders';
import {IndividualBills} from '@/features/staff/individual-bills';
import BillPreview from '@/features/staff/bill-preview';
import {Receipt} from '@/features/staff/table-billing';
import {closeTableSession,addTable,loadBills,loadStaffOrders,loadTables} from '@/features/staff/actions';
import StaffSidebar from '@/features/staff/staff-sidebar';
import TableQr from '@/features/staff/table-qr';
import {money, type Bill, type DiningTable} from '@/lib/types';
import '../staff.css';
import './tables.css';
import './active-orders.css';

const path = '/admin/tables';
const label = (number: number) => 'Table ' + String(number).padStart(2,'0');
const count = (n: number, noun: string) => n+' '+noun+(n===1?'':'s');
const tableUrl = (table: DiningTable) => path+'?table='+table.number;
function TableDetail({table,bills,canClose}: {table: DiningTable;bills:Bill[];canClose:boolean}) {
  const orders = ordersFor(table);
  const total = orders.reduce((sum,o)=>sum+o.subtotal,0);
  const paidOrders=new Set(bills.filter(bill=>bill.status==='Paid').flatMap(bill=>bill.orders));
  const settled=orders.length>0 && orders.every(order=>paidOrders.has(order.number));
  const payment=settled?'Paid':paidOrders.size?'Part paid':'Unpaid';
  const stats = table.opened ? [['Table total',money(total)],['Orders',orders.length],['Guests',table.guests.length],['Payment',payment]] :
    [['Guests',0],['Active orders',0],['Table total',money(0)],['Status','Available']];
  const base=tableUrl(table);
  return <>
    <p>{table.opened ? 'Session #'+table.session?.slice(0,8)+'　·　Opened '+new Date(table.opened).toLocaleTimeString('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'})+'　·　'+count(table.guests.length,'guest') : 'Available · Ready for guests'}</p>
    <section className="floor-grid" aria-label="Session totals">{stats.map(([title,value]) =>
      <div className="floor-stat" key={title}><small>{title}</small><strong>{value}</strong></div>)}</section>
    {table.opened && <section><h2>Orders by guest</h2>
      {orders.length ? <div className="floor-scroll"><table><thead><tr>{['Guest','Order','Items','Subtotal','Status'].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{orders.map(o=><tr key={o.number}><td><strong>{o.guest}</strong></td><td>#{o.number}</td><td>{o.items.map(i=>(i.qty>1?i.qty+' × ':'')+i.name).join(', ')}</td><td>{money(o.subtotal)}</td><td>{o.status}</td></tr>)}</tbody>
      </table></div> : <p>No orders yet.</p>}</section>}
    <div className={'table-actions '+(table.opened?'occupied':'available')}>
      {table.opened ? <>
        <Link href={base+'&view=individual'}>Individual bills</Link><Link href={base+'&view=combined'}>Combined bill</Link>
        <Link href={base+'&view=qr'}>Table QR</Link>
      </> : <><Link href={path}>Back to tables</Link><Link href={base+'&view=qr'}>View table QR</Link></>}
    </div>
    {canClose && table.session && (orders.length===0 || settled) && <form className="payment-actions"
      action={closeTableSession.bind(null,table.number,table.session)}>
      <button className="primary">Close table session</button>
    </form>}
  </>;
}

const closureMessages:Record<string,string> = {
  payment:'Print the bills for all unpaid orders before closing.',
  orders:'Mark all orders as served before closing.',
  requests:'Complete the outstanding service requests before closing.',
  closed:'Table session closed.'
};
const billingTitles = {individual:'Individual bills',combined:'Bill preview'};
export default async function TablesPage({searchParams}: {searchParams: Promise<{table?:string;view?:string;bill?:string;billing?:string;error?:string;guest?:string;closure?:string}>}) {
  const query=await searchParams;
  const activeOrders=query.view==='orders' && query.table===undefined ? await loadStaffOrders() : null;
  const {tables,role}=activeOrders ? {tables:[],role:activeOrders.role} : await loadTables();
  const selected = tables.find(t=>String(t.number)===query.table);
  if (query.table !== undefined && !selected) notFound();
  const anchor = selected?.guests[0];
  const bills = anchor ? await loadBills(anchor.id) : [];
  const bill = bills.find(b => String(b.number) === query.bill);
  if (query.bill && !bill) notFound();
  if (selected && query.view==='payment') redirect(tableUrl(selected));
  const qr = selected && query.view==='qr';
  const add = !selected && query.view==='add' && role==='admin';
  const billing = selected && (query.view==='individual'||query.view==='combined') ? query.view : null;
  const guest=selected?.guests.find(g=>g.id===query.guest);
  if (query.guest && !guest) notFound();
  const title = bill || (guest && billing==='individual') ? 'Bill preview' : add ? 'Add table' : billing ? billingTitles[billing] : selected ? label(selected.number)+(qr?' QR':'') : 'Tables';
  const date = new Date().toLocaleDateString('en-GB',{timeZone:'Asia/Bangkok',weekday:'long',day:'numeric',month:'long'});
  return <main className="staff-board floor-board"><StaffSidebar role={role} active="tables"/>
    <div className="kitchen-content"><header>Myint Myat Thu Restaurant<span>{date}</span></header>
      <div className="floor-heading"><h1>{title}</h1>
        {!selected && !add && role==='admin' && <Link className="floor-action add-table" href={path+'?view=add'}>Add table</Link>}
        {!bill && !(guest && billing==='individual') && billing!=='combined' && (selected?.opened || qr || billing || add) && <Link className="floor-action" href={selected && (qr||billing)?tableUrl(selected):path}>{billing==='individual'?'Return to table':qr||billing?'Back to table':'Back to tables'}</Link>}
      </div>
      {bill && selected ? <Receipt table={selected.number} bill={bill}/> :
        qr && selected ? <><p>Place the code where guests can scan it from their seats.</p><TableQr lanHost={process.env.MMT_LAN_HOST} token={selected.token} label={label(selected.number)}/></> :
        selected && billing==='individual' ? <IndividualBills table={selected} bills={bills} selected={guest} canPay={role==='admin'}/> :
        selected && billing==='combined' ? <BillPreview table={selected} bills={bills} canPay={role==='admin'}/> :
        selected ? <><TableDetail table={selected} bills={bills} canClose={role==='admin'}/>
          {query.closure && <p role="status">{closureMessages[query.closure]}</p>}</> :
        add ? <form className="billing-form table-create" action={addTable}><label>Table number<input name="number" type="number" min="1" max="2147483647" required/></label>
          <button className="primary">Add table</button>{query.error && <p role="alert">{query.error==='exists'?'This table number already exists.':'Enter a positive table number.'}</p>}</form> :
        <><p>Manage dining sessions and table QR codes.</p>
          <nav className="table-views" aria-label="Table views">
            <Link href={path} aria-current={!activeOrders?'page':undefined}>All tables</Link>
            <Link href={path+'?view=orders'} aria-current={activeOrders?'page':undefined}>Active orders</Link>
          </nav>
          {activeOrders ? <ActiveOrders tables={activeOrders.tables}/> : <DiningRoom tables={tables}/>}
        </>}
    </div></main>;
}
