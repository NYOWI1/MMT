'use client';

import {useState} from 'react';
import {money,type ReportRow} from '@/lib/types';

const dateFormat=new Intl.DateTimeFormat('en-GB',{
  day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Bangkok'
});

export default function DailySalesChart({sales,monthLabel}: {
  sales:ReportRow[];
  monthLabel:string;
}) {
  const [selected,setSelected]=useState<string>();
  const day=sales.find(row=>row.label===selected);
  const peak=Math.max(100,...sales.map(row=>row.amount??0));

  return <>
    <div className="report-chart" role="region" aria-label={'Daily sales chart for '+monthLabel} tabIndex={0}>
      <div className="report-chart-plot">
        <div className="report-chart-scale" aria-hidden="true">
          <span>{money(peak)}</span><span>{money(Math.round(peak/2))}</span><span>{money(0)}</span>
        </div>
        <ol className="report-bars">
          {sales.map(row=>{
            const amount=row.amount??0;
            const date=dateFormat.format(new Date(row.label+'T00:00:00Z'));
            return <li key={row.label}>
              <button type="button" aria-pressed={selected===row.label} aria-label={date+', '+money(amount)}
                onClick={()=>setSelected(row.label)}>
                <span className="report-bar-track" aria-hidden="true">
                  <span className="report-bar" style={{height:(amount/peak*100)+'%'}}/>
                </span>
                <time dateTime={row.label}>{Number(row.label.slice(-2))}</time>
              </button>
            </li>;
          })}
        </ol>
      </div>
    </div>
    <div className="report-day-total" role="status">
      {day ? <><time dateTime={day.label}>{dateFormat.format(new Date(day.label+'T00:00:00Z'))}</time>
        <span>Confirmed sales <strong>{money(day.amount??0)}</strong></span></> :
        <span>Select a day to see its confirmed sales.</span>}
    </div>
  </>;
}
