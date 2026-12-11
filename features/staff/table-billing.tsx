'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useRef,useState} from 'react';
import type {Bill,PrintPaymentResult} from '@/lib/types';

export function Receipt({table,bill,returnHref,returnLabel}: {table:number;bill:Bill;returnHref?:string;returnLabel?:string}) {
  return <PrintableReceipt table={table} guest={bill.guest} reference={'Bill #'+bill.number} time={bill.time}
    status={bill.status} paymentMethod={bill.paymentMethod} items={bill.items} total={bill.total} returnHref={returnHref} returnLabel={returnLabel} paymentRequired={bill.status==='Unpaid'}/>;
}

type ReceiptProps = {
  returnHref?:string; returnLabel?:string; paymentMethod?:Bill['paymentMethod'];
  payOnPrint?:(method:'Cash'|'Scan')=>Promise<PrintPaymentResult>; paymentRequired?:boolean;
  table:number; guest:string|null; reference:string; time:string; status:string; items:Bill['items']; total:number
};
const baht = (satang:number) => '฿'+(satang/100).toLocaleString('en-GB',{maximumFractionDigits:2});
export function PrintableReceipt({table,guest,reference,time,status,paymentMethod,items,total,returnHref,returnLabel,payOnPrint,paymentRequired}:ReceiptProps) {
  const router=useRouter();
  const [method,setMethod]=useState<'Cash'|'Scan'>('Cash');
  const [paid,setPaid]=useState<{numbers:number[];method:'Cash'|'Scan'}>();
  const [awaitingPrintConfirmation,setAwaitingPrintConfirmation]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const inFlight=useRef(false);
  const receiptStatus=paid?'Paid':status;
  const receiptMethod=paid?.method??paymentMethod;
  const receiptReference=paid ? paid.numbers.map(number=>'Bill #'+number).join(', ') : reference;

  function print() {
    if(inFlight.current || !items.length || (paymentRequired && !paid && !payOnPrint)) return;
    setError('');
    window.print();
    if(payOnPrint && !paid) setAwaitingPrintConfirmation(true);
  }

  async function confirmPrinted() {
    if(!payOnPrint || !awaitingPrintConfirmation || paid || inFlight.current) return;
    inFlight.current=true;
    setBusy(true);
    setError('');
    try {
      const result=await payOnPrint(method);
      if(!result) {
        setError('The unpaid orders changed. Refresh this bill before recording payment.');
        return;
      }
      if('combinedRequired' in result) {
        setError('These orders are on an existing combined bill. Open Combined bill to settle it.');
        return;
      }
      setPaid(result);
      setAwaitingPrintConfirmation(false);
      router.refresh();
    } catch {
      setError('Could not record the payment. Check the bill before retrying.');
    } finally {
      inFlight.current=false;
      setBusy(false);
    }
  }

  const date=new Date(time);
  const day=date.toLocaleDateString('en-GB',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric'});
  const hour=date.toLocaleTimeString('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'});
  return <><p className="bill-subtitle">Printable copy　·　{receiptStatus==='Unpaid'?'Payment pending':receiptStatus}</p>
    <div className="bill-layout">
      <article className="bill-paper receipt-paper"><h2>Myint Myat Thu Restaurant</h2>
        <div>{guest ?? 'Combined bill'}　·　Table {String(table).padStart(2,'0')}　|　{receiptReference}</div>
        <p>{day}　·　{hour}　·　{receiptStatus}</p>
        {receiptStatus==='Paid' && receiptMethod && <p>Paid by {receiptMethod}</p>}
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
      <div className="bill-actions">
        {payOnPrint && !paid && <label>Payment method<select value={method} disabled={busy||awaitingPrintConfirmation}
          onChange={event=>setMethod(event.target.value==='Scan'?'Scan':'Cash')}>
          <option>Cash</option><option>Scan</option>
        </select></label>}
        {paymentRequired && !paid && !payOnPrint &&
          <p>Ask an administrator to print and settle this bill from the table.</p>}
        {awaitingPrintConfirmation ? <>
          <p>Confirm only if the bill printed and you received the payment.</p>
          <button className="primary" disabled={busy} onClick={()=>void confirmPrinted()}>
            {busy?'Recording payment…':'Printed and paid'}
          </button>
          <button className="floor-action" disabled={busy} onClick={()=>{
            setAwaitingPrintConfirmation(false);
            setError('');
          }}>Cancel print confirmation</button>
        </> : <button className="primary" disabled={!items.length||!!(paymentRequired&&!paid&&!payOnPrint)}
          onClick={print}>Print bill</button>}
        {error && <p role="alert">{error}</p>}
        <Link className="floor-action" prefetch={false} href={returnHref??('/admin/tables?table='+table)}>{returnLabel??'Return to table'}</Link>
      </div>
    </div></>;
}
