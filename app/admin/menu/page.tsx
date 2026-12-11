import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {notFound} from 'next/navigation';
import CategoryManager from '@/features/staff/category-manager';
import MenuItemForm from '@/features/staff/menu-item-form';
import MenuDeleteDialog from '@/features/staff/menu-delete-dialog';
import {loadAdminMenu, setAvailability} from '@/features/staff/actions';
import StaffSidebar from '@/features/staff/staff-sidebar';
import {money} from '@/lib/types';
import '../staff.css';
import './menu.css';

export default async function AdminMenuPage({searchParams}:{searchParams:Promise<{error?:string;view?:string;result?:string;item?:string}>}) {
  const [menu,query]=await Promise.all([loadAdminMenu(),searchParams]);
  const item=query.view==='edit' ? menu.items.find(dish=>String(dish.id)===query.item) : undefined;
  if (query.view==='edit' && !item) notFound();
  const date=new Date().toLocaleDateString('en-GB',{timeZone:'Asia/Bangkok',weekday:'long',day:'numeric',month:'long'});
  return <main className="staff-board catalog-board"><StaffSidebar role={menu.role} active="menu"/>
    <div className="kitchen-content">
      <header>Myint Myat Thu Restaurant<span>{date}</span></header>
      {query.view==='categories' ? <CategoryManager categories={menu.categories} result={query.result}/> : query.view==='add' || item ? <><h1>{item?'Edit food item':'Add food item'}</h1><MenuItemForm key={item?.id??'new'} categories={menu.categories} target={item?.id??randomUUID()} item={item}/></> : <>
      <div className="catalog-heading"><h1>Menu management</h1><Link className="primary" href="/admin/menu?view=add">Add food item</Link></div><p>Choose which dishes guests can order.</p>
      {query.result==='added' && <p role="status">Dish added to the menu.</p>}
      {query.result==='updated' && <p role="status">Dish updated.</p>}
      {query.result==='deleted' && <p role="status">Dish removed from the menu.</p>}
      {query.error==='missing' && <p role="alert">This dish is no longer on the menu.</p>}
      <section><h2>Menu items</h2>
        {menu.items.length ? <table className="catalog-table">
          <thead><tr>{['Dish','Category','Price','Availability','Actions'].map(title=><th scope="col" key={title}>{title}</th>)}</tr></thead>
          <tbody>{menu.items.map(item=><tr key={item.id}>
            <th scope="row">{item.name}</th><td>{item.category}</td><td>{money(item.price)}</td>
            <td><form action={setAvailability.bind(null,item.id,!item.available)}>
              <button type="submit" role="switch" aria-checked={item.available} aria-label={item.name+' availability'}>
                <span className="availability-track" aria-hidden="true"/>{item.available?'Available':'Unavailable'}
              </button>
            </form></td>
            <td><div className="catalog-actions"><Link aria-label={'Edit '+item.name} href={'/admin/menu?view=edit&item='+item.id}>Edit</Link><MenuDeleteDialog id={item.id} name={item.name}/></div></td>
          </tr>)}</tbody>
        </table> : <p>No menu items yet.</p>}
      </section><Link className="category-back" href="/admin/menu?view=categories">Manage categories</Link></>}
    </div>
  </main>;
}
