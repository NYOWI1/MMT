import Link from 'next/link';
import {money, type StaffOrders} from '@/lib/types';

const columns=['Table','Orders','Total','Latest order','Stage','Payment'];
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'});

export default function ActiveOrders({tables}:{tables:StaffOrders['tables']}) {
  return (
      <section><h2>Active orders</h2>
        {tables.length ? <div className="service-orders"><table><thead><tr>{columns.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{tables.map(t=><tr key={t.number}>
            <th scope="row"><Link href={'/admin/tables?table='+t.number}>Table {String(t.number).padStart(2,'0')}</Link></th>
            <td data-label="Orders">{t.orders}</td><td data-label="Total">{money(t.total)}</td>
            <td data-label="Latest order"><time dateTime={t.latest}>{clock.format(new Date(t.latest))}</time></td>
            <td data-label="Stage">{t.stage}</td><td data-label="Payment">{t.payment}<span aria-hidden="true">　→</span></td>
          </tr>)}</tbody></table></div> : <p>No submitted orders at open tables.</p>}
      </section>
  );
}
