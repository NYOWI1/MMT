'use client';
import {useActionState} from 'react';
import Link from 'next/link';
import {saveMenuItem} from './actions';
import type {AdminMenu} from '@/lib/types';

export default function MenuItemForm({categories,target,item}:{categories:AdminMenu['categories'];target:string|number;item?:AdminMenu['items'][number]}) {
  const [error,action,pending]=useActionState(saveMenuItem.bind(null,target),'');
  return <form action={action} className="dish-form">
    <label>Name<input name="name" defaultValue={item?.name} required maxLength={120}/></label>
    <label>Category<select name="category" defaultValue={item?.categoryId} required>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <label>Price (THB)<input name="price" defaultValue={item ? (item.price/100).toFixed(2) : undefined} type="number" min="0" max="21474836.47" step="0.01" required/></label>
    <label>Prep time (minutes)<input name="prep" defaultValue={item?.prepMinutes??undefined} type="number" min="1" max="1440"/></label>
    <label>Description<textarea name="description" defaultValue={item?.description} maxLength={1000} rows={2}/></label>
    <label>Availability<select name="availability" defaultValue={item?.available===false ? 'unavailable' : 'available'}><option value="available">Available</option><option value="unavailable">Unavailable</option></select></label>
    <label>{item?.photo ? 'Replace food photo' : 'Food photo'}
      {item?.photo && <img className="dish-form-preview" src={item.photo} alt={item.name}/>}
      <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>{
      const input=event.currentTarget;
      input.setCustomValidity((input.files?.[0]?.size??0)>5*1024*1024?'Choose a photo smaller than 5 MB.':'');
    }}/><small>JPEG, PNG or WebP · Up to 5 MB</small></label>
    {error && <p role="alert">{error}</p>}
    <div className="dish-form-actions"><button className="primary" disabled={pending}>{pending?'Saving…':'Save item'}</button><Link href="/admin/menu">Cancel</Link></div>
  </form>;
}
