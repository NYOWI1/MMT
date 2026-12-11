import {money,type Bill,type DiningTable} from '@/lib/types';
import {PrintableReceipt,Receipt} from './table-billing';
import {payPrintedBill} from './actions';

export default function BillPreview({table,bills,guest,canPay}: {
  table:DiningTable; bills:Bill[]; guest?:DiningTable['guests'][number]; canPay:boolean
}) {
  const orders=(guest?[guest]:table.guests).flatMap(member=>member.orders.map(order=>({...order,guest:member.name})));
  const paidOrders=new Set(bills.filter(bill=>bill.status==='Paid').flatMap(bill=>bill.orders));
  const outstanding=orders.filter(order=>!paidOrders.has(order.number));
  const displayed=outstanding.length?outstanding:orders;
  const issued=bills.find(bill=>(guest?bill.guest!==null:bill.guest===null) &&
    bill.orders.length===displayed.length && displayed.every(order=>bill.orders.includes(order.number)));
  if (issued?.status==='Paid') return <Receipt table={table.number} bill={issued}/>;

  const items=displayed.flatMap(order=>order.items.map(item=>({...item,guest:order.guest})));
  const total=items.reduce((sum,item)=>sum+item.qty*item.price,0);
  const payment=outstanding.length && canPay && table.session
    ? payPrintedBill.bind(null,table.session,guest?.id??'',outstanding.map(order=>order.number).sort((a,b)=>a-b).join(','))
    : undefined;
  return <>
    {outstanding.length>0 && outstanding.length<orders.length && <p>Outstanding items · {money(total)}</p>}
    <PrintableReceipt key={displayed.map(order=>order.number).join(',')} table={table.number} guest={guest?.name??null}
      reference={issued?'Bill #'+issued.number:guest?'Individual bill':'Combined bill'}
      time={issued?.time??new Date().toISOString()} status={outstanding.length?'Unpaid':orders.length?'Paid':'No orders'}
      items={items} total={total} payOnPrint={payment} paymentRequired={outstanding.length>0}/>
  </>;
}
