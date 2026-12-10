'use client';
import {useState} from 'react';
import {serviceKinds,type ServiceRequest} from '@/lib/types';

type Kind = ServiceRequest['kind'];
export default function TableService({requests,send,busy}:{requests:ServiceRequest[];send:(kind:Kind,message:string)=>Promise<string>;busy:boolean}){
  const [selected,setSelected]=useState<Kind|null>(null);
  const [note,setNote]=useState('');
  const [bill,setBill]=useState('Individual bill');
  const [feedback,setFeedback]=useState('');
  async function confirm(){
    if(!selected)return;
    const message=selected==='Request bill'?[bill,note.trim()].filter(Boolean).join(' · '):note.trim();
    const result=await send(selected,message);
    setFeedback(result);
    if(result==='Request sent'||result==='Already requested')setSelected(null);
  }
  return <>
    <div className="service-choices">{serviceKinds.map(kind=><button key={kind} aria-pressed={selected===kind}
      disabled={busy||requests.some(r=>r.kind===kind&&r.status!=='Completed')}
      onClick={()=>{setSelected(kind);setNote('');setFeedback('')}}>{kind}</button>)}</div>
    {selected&&<form className="service-form" onSubmit={e=>{e.preventDefault();void confirm()}}>
      <h2>{selected}</h2>
      {selected==='Request bill'&&<label>Billing method<select value={bill} onChange={e=>setBill(e.target.value)}><option>Individual bill</option><option>Combined table bill</option></select></label>}
      <label>{selected==='Other request'?'Message':'Optional message'}<textarea rows={2} maxLength={selected==='Request bill'?210:240}
        value={note} onChange={e=>setNote(e.target.value)} required={selected==='Other request'} /></label>
      <button className="primary" disabled={busy||(selected==='Other request'&&!note.trim())}>Send request</button>
      <button type="button" disabled={busy} onClick={()=>setSelected(null)}>Cancel</button>
    </form>}
    {feedback&&<p role="status">{feedback}</p>}
    {requests.length>0&&<section className="request-history"><h2>Your requests</h2>
      {requests.map(r=><div className="line" key={r.id}><div><b>{r.kind}</b><small>{r.message}</small>
        <small>{new Date(r.time).toLocaleTimeString('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit'})}</small></div><strong>{r.status}</strong></div>)}
    </section>}
  </>;
}
