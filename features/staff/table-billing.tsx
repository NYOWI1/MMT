import Link from 'next/link';
import PrintBill from './print-bill';
import type {Bill} from '@/lib/types';

export function Receipt({table,bill}: {table: number; bill: Bill}) {
  return <PrintableReceipt table={table} guest={bill.guest} reference={'Bill #'+bill.number} time={bill.time}
    status={bill.status} items={bill.items} total={bill.total}/>;
}

type ReceiptProps = {
  table:number; guest:string|null; reference:string; time:string; status:string; items:Bill['items']; total:number
};
const baht = (satang:number) => '฿'+(satang/100).toLocaleString('en-GB',{maximumFractionDigits:2});
export function PrintableReceipt({table,guest,reference,time,status,items,total}:ReceiptProps) {
  const date=new Date(time);
  const day=date.toLocaleDateString('en-GB',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric'});
  const hour=date.toLocaleTimeString('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'});
  return <><p className="bill-subtitle">Printable copy　·　{status==='Unpaid'?'Payment pending':status}</p>
    <div className="bill-layout">
      <article className="bill-paper receipt-paper"><h2>Myint Myat Thu Restaurant</h2>
        <div>{guest ?? 'Combined bill'}　·　Table {String(table).padStart(2,'0')}　|　{reference}</div>
        <p>{day}　·　{hour}　·　{status}</p>
        <ul>{items.map((item,index)=><li className="bill-line" key={index}>
          <span>{item.guest} · {item.name}</span><span>{item.qty} × {baht(item.price)}</span>
        </li>)}</ul>
        {!items.length && <p>No submitted items yet.</p>}
        <div className="receipt-totals">
          <div className="bill-line">Subtotal <span>{baht(total)}</span></div>
          <div className="bill-line">Charges <span>{baht(0)}</span></div>
          <div className="bill-line">Grand total <strong>{baht(total)}</strong></div>
        </div>
      </article>
      <div className="bill-actions"><PrintBill/><Link className="floor-action" href={'/admin/tables?table='+table}>Return to table</Link></div>
    </div></>;
}
