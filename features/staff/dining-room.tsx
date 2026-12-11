import Link from 'next/link';
import {money,type DiningTable} from '@/lib/types';

const label = (number:number) => 'Table '+String(number).padStart(2,'0');
const count = (n:number,noun:string) => n+' '+noun+(n===1?'':'s');
const tableUrl = (table:DiningTable) => '/admin/tables?table='+table.number;

export function ordersFor(table: DiningTable) {
  return table.guests.flatMap(guest => guest.orders.map(order => ({
    ...order, guest: guest.name,
    subtotal: order.items.reduce((sum, item) => sum + item.price * item.qty, 0)
  }))).sort((a,b)=>b.number-a.number);
}

export function DiningRoom({tables,showActiveOrders=false}:{tables:DiningTable[];showActiveOrders?:boolean}) {
  return <section className="dining-room"><h2>Dining room</h2><div className="floor-grid">
    {tables.map(table=>{
      const orders=ordersFor(table);
      const orderCount=showActiveOrders ? orders.filter(order=>order.status!=='Served').length : orders.length;
      return <Link className="floor-card" key={table.number} href={tableUrl(table)}>
        <strong>{label(table.number)}</strong><span>{table.opened?'●  Occupied':'○  Available'}</span>
        <small>{count(table.guests.length,'guest')}　·　{orderCount ? count(orderCount,showActiveOrders?'active order':'order') : 'No active orders'}{orders.length>0 && '　·　'+money(orders.reduce((sum,o)=>sum+o.subtotal,0))}</small>
      </Link>;
    })}
  </div></section>;
}
