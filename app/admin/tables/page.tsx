import Link from 'next/link';
import {notFound} from 'next/navigation';
import ActiveOrders from '@/features/staff/active-orders';
import {IndividualBills} from '@/features/staff/individual-bills';
import {PrintableReceipt, Receipt} from '@/features/staff/table-billing';
import {closeTableSession,confirmPayment,addTable,loadBills,loadStaffOrders,loadTables} from '@/features/staff/actions';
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
function ordersFor(table: DiningTable) {
  return table.guests.flatMap(guest => guest.orders.map(order => ({
    ...order, guest: guest.name,
    subtotal: order.items.reduce((sum, item) => sum + item.price * item.qty, 0)
  }))).sort((a,b)=>b.number-a.number);
}

function DiningRoom({tables}:{tables:DiningTable[]}) {
  return <section className="dining-room"><h2>Dining room</h2><div className="floor-grid">
    {tables.map(table=>{
      const orders=ordersFor(table);
      return <Link className="floor-card" key={table.number} href={tableUrl(table)}>
        <strong>{label(table.number)}</strong><span>{table.opened?'●  Occupied':'○  Available'}</span>
        <small>{count(table.guests.length,'guest')}　·　{orders.length ? count(orders.length,'order')+'　·　'+money(orders.reduce((sum,o)=>sum+o.subtotal,0)) : 'No active orders'}</small>
      </Link>;
    })}
  </div></section>;
}

function paymentSummary(orders:ReturnType<typeof ordersFor>,bills:Bill[]) {
  const paid=bills.filter(bill=>bill.status==='Paid');
  const outstanding=orders.reduce((sum,o)=>sum+o.subtotal,0)-paid.reduce((sum,b)=>sum+b.total,0);
  const paidUnits=paid.reduce((sum,b)=>sum+b.items.reduce((n,i)=>n+i.qty,0),0);
  const units=orders.reduce((sum,o)=>sum+o.items.reduce((n,i)=>n+i.qty,0),0);
  const unsettled=units>paidUnits;
  const status=units && !unsettled ? 'Paid' : paid.length ? 'Part paid' : 'Unpaid';
  return {outstanding,unsettled,status};
}

function CombinedPreview({table,bills}: {table:DiningTable; bills:Bill[]}) {
  const orders=ordersFor(table);
  const [bill]=bills;
  if (bills.length===1 && bill.guest===null && orders.length===bill.orders.length &&
      orders.every(order=>bill.orders.includes(order.number))) {
    return <Receipt table={table.number} bill={bill}/>;
  }
  const items=orders.flatMap(order=>order.items.map(item=>({...item,guest:order.guest})));
  const reference=bills.length ? 'Bills '+bills.map(b=>'#'+b.number).join(', ') : 'Table summary';
  return <PrintableReceipt table={table.number} guest={null} reference={reference} time={new Date().toISOString()}
    status={paymentSummary(orders,bills).status} items={items} total={orders.reduce((sum,o)=>sum+o.subtotal,0)}/>;
}

function TableDetail({table,bills}: {table: DiningTable;bills:Bill[]}) {
  const orders = ordersFor(table);
  const total = orders.reduce((sum,o)=>sum+o.subtotal,0);
  const {status:payment}=paymentSummary(orders,bills);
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
        <Link href={base+'&view=qr'}>Table QR</Link><Link href={base+'&view=payment'}>Review payment</Link>
      </> : <><Link href={path}>Back to tables</Link><Link href={base+'&view=qr'}>View table QR</Link></>}
    </div>
  </>;
}

function PaymentReview({table,bills,canConfirm,changed,closure}: {
  table:DiningTable; bills:Bill[]; canConfirm:boolean; changed:boolean; closure?:string
}) {
  const orders=ordersFor(table);
  const {outstanding,unsettled,status}=paymentSummary(orders,bills);
  const stats=[['Outstanding',money(outstanding)],['Guests',table.guests.length],['Bills',bills.length],
    ['Payment',status]];
  const enabled=canConfirm && !!table.session && unsettled;
  const received=status==='Paid' && !!table.session;
  const back=<Link className="floor-action" href={tableUrl(table)}>Back to table</Link>;
  return <>
    <p>{label(table.number)}　·　{received?'Payment received.':'Review the amount collected before confirming.'}</p>
    <section className="floor-grid" aria-label="Payment summary">
      {stats.map(([title,value])=><div className="floor-stat" key={title}><small>{title}</small><strong>{value}</strong></div>)}
    </section>
    {closure && <p role="status">{closureMessages[closure]}</p>}
    {received ? <div className="payment-actions">
      {canConfirm && table.session && <form action={closeTableSession.bind(null,table.number,table.session)}>
        <button className="primary">Close table session</button>
      </form>}
      {back}
    </div> : <form className="payment-form" action={confirmPayment.bind(null,table.number,table.session??'',outstanding,orders[0]?.number??0)}>
      <label>Payment method<select name="method" defaultValue="Cash" disabled={!enabled}><option>Cash</option><option>Scan</option></select></label>
      {changed && <p role="status">The table balance changed. Review the current amount before confirming.</p>}
      {!canConfirm && <p>Ask an administrator to confirm receipt.</p>}
      <div className="payment-actions"><button className="primary" disabled={!enabled}>Confirm {money(outstanding)} received</button>
        {back}</div>
    </form>}
  </>;
}

const closureMessages:Record<string,string> = {
  payment:'Confirm payment for all orders before closing.',
  orders:'Mark all orders as served before closing.',
  requests:'Complete the outstanding service requests before closing.',
  closed:'Table session closed.'
};
const billingTitles = {individual:'Individual bills',combined:'Bill preview',payment:'Confirm payment'};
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
  const qr = selected && query.view==='qr';
  const add = !selected && query.view==='add' && role==='admin';
  const billing = selected && (query.view==='individual'||query.view==='combined'||query.view==='payment') ? query.view : null;
  const guest=selected?.guests.find(g=>g.id===query.guest);
  if (query.guest && !guest) notFound();
  const title = bill || (guest && billing==='individual') ? 'Bill preview' : add ? 'Add table' : billing ? billingTitles[billing] : selected ? label(selected.number)+(qr?' QR':'') : 'Tables';
  const date = new Date().toLocaleDateString('en-GB',{timeZone:'Asia/Bangkok',weekday:'long',day:'numeric',month:'long'});
  return <main className="staff-board floor-board"><StaffSidebar role={role} active="tables"/>
    <div className="kitchen-content"><header>Myint Myat Thu Restaurant<span>{date}</span></header>
      <div className="floor-heading"><h1>{title}</h1>
        {!selected && !add && role==='admin' && <Link className="floor-action add-table" href={path+'?view=add'}>Add table</Link>}
        {!bill && !(guest && billing==='individual') && billing!=='combined' && billing!=='payment' && (selected?.opened || qr || billing || add) && <Link className="floor-action" href={selected && (qr||billing)?tableUrl(selected):path}>{billing==='individual'?'Return to table':qr||billing?'Back to table':'Back to tables'}</Link>}
      </div>
      {bill && selected ? <Receipt table={selected.number} bill={bill}/> :
        qr && selected ? <><p>Place the code where guests can scan it from their seats.</p><TableQr lanHost={process.env.MMT_LAN_HOST} token={selected.token} label={label(selected.number)}/></> :
        selected && billing==='payment' ? <PaymentReview table={selected} bills={bills} canConfirm={role==='admin'} changed={query.error==='changed'} closure={query.closure}/> :
        selected && billing==='individual' ? <IndividualBills table={selected} bills={bills} selected={guest} empty={query.billing==='empty'}/> :
        selected && billing==='combined' ? <CombinedPreview table={selected} bills={bills}/> :
        selected ? <><TableDetail table={selected} bills={bills}/>
          {query.closure==='closed' && <p role="status">Table session closed.</p>}</> :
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
