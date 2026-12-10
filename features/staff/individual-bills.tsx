import Link from 'next/link';
import {money, type Bill, type DiningTable} from '@/lib/types';
import {PrintableReceipt, Receipt} from './table-billing';

type Guest = DiningTable['guests'][number];

export function IndividualBills({table,bills,selected,empty}: {
  table:DiningTable; bills:Bill[]; selected?:Guest; empty:boolean
}) {
  const base='/admin/tables?table='+table.number;
  const list=base+'&view=individual';
  const label='Table '+String(table.number).padStart(2,'0');
  const byOrder=new Map<number,Bill>();
  for (const bill of bills) for (const number of bill.orders) byOrder.set(number,bill);
  function summary(guest:Guest) {
    const items=guest.orders.flatMap(order=>order.items);
    const paid=guest.orders.filter(order=>byOrder.get(order.number)?.status==='Paid').length;
    return {
      count:items.reduce((sum,i)=>sum+i.qty,0),
      total:items.reduce((sum,i)=>sum+i.qty*i.price,0),
      status:!items.length?'No orders':!paid?'Unpaid':paid===guest.orders.length?'Paid':'Part paid'
    };
  }
  if (selected) {
    const {total,status}=summary(selected);
    const billsForGuest=bills.filter(b=>selected.orders.some(o=>b.orders.includes(o.number)));
    const [bill]=billsForGuest;
    if (bill?.guest && selected.orders.every(order=>bill.orders.includes(order.number))) {
      return <Receipt table={table.number} bill={bill}/>;
    }
    const reference=billsForGuest.length ? 'Bill '+billsForGuest.map(b=>'#'+b.number).join(', ') : 'Individual bill preview';
    return <PrintableReceipt table={table.number} guest={selected.name} reference={reference} time={new Date().toISOString()}
      status={status} items={selected.orders.flatMap(o=>o.items.map(i=>({...i,guest:selected.name})))} total={total}/>;

  }
  return <><p>Choose a guest to preview their itemized bill.</p>
    {empty && <p role="status">All submitted items for this guest already have a bill.</p>}
    <section className="individual-list"><h2>{label}</h2>
      <table><thead><tr>{['Guest','Items','Total','Payment'].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead>
        <tbody>{table.guests.map(guest=>{
          const {count,total,status}=summary(guest);
          return <tr key={guest.id}><th scope="row"><Link href={list+'&guest='+guest.id} aria-label={'Preview bill for '+guest.name}>{guest.name}</Link></th>
            <td>{count}</td><td>{money(total)}</td><td>{status} <span aria-hidden="true">→</span></td></tr>;
        })}</tbody></table>
      {!table.guests.length && <p>No guests at this table yet.</p>}
    </section></>;
}
