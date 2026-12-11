import Link from 'next/link';
import {ArrowDown,ArrowUp} from 'lucide-react';
import {moveMenuCategory,saveMenuCategory,setCategoryEnabled} from './actions';
import MenuDeleteDialog from './menu-delete-dialog';
import type {AdminMenu} from '@/lib/types';

const feedback = {
  deleted: 'Category deleted.',
  'in-use': 'Move its dishes to another category or delete them before deleting this category.',
  enabled: 'Category enabled.',
  disabled: 'Category disabled.',
  moved: 'Category order updated.',
  boundary: 'This category is already at the end of the list in that direction.',
  saved: 'Category saved.',
  duplicate: 'A category with that name already exists.',
  missing: 'This category no longer exists.',
  invalid: 'Enter a category name between 1 and 80 characters.'
};

export default function CategoryManager({categories,result}: {
  categories: AdminMenu['categories'];
  result?: string;
}) {
  const message=result && Object.hasOwn(feedback,result) ? feedback[result as keyof typeof feedback] : null;
  return <>
    <div className="catalog-heading">
      <h1>Manage categories</h1>
      <Link className="category-back" href="/admin/menu">Back to menu</Link>
    </div>
    {message && <p role={(['deleted','saved','moved','enabled','disabled'].includes(result??''))?'status':'alert'}>{message}</p>}
    <section className="category-list">
      <form className="category-form" action={saveMenuCategory.bind(null,0)}>
        <label>New category<input name="name" required maxLength={80}/></label>
        <button className="primary">Add category</button>
      </form>
      <h2>Categories</h2>
      {categories.map((category,index)=><div className="category-row" key={category.id}>
        <form className="category-form" key={category.name} action={saveMenuCategory.bind(null,category.id)}>
          <input name="name" aria-label={'Category name for '+category.name} defaultValue={category.name} required maxLength={80}/>
          <button aria-label={'Rename '+category.name}>Rename</button>
        </form>
        <form className="category-move" action={moveMenuCategory.bind(null,category.id)}>
          <button name="direction" value="up" aria-label={'Move '+category.name+' up'} disabled={index===0}><ArrowUp size={18}/></button>
          <button name="direction" value="down" aria-label={'Move '+category.name+' down'} disabled={index===categories.length-1}><ArrowDown size={18}/></button>
        </form>
        <form className="category-availability" action={setCategoryEnabled.bind(null,category.id,!category.enabled)}>
          <button type="submit" role="switch" aria-checked={category.enabled} aria-label={category.name+' availability'}>
            <span className="availability-track" aria-hidden="true"/>{category.enabled?'Enabled':'Disabled'}
          </button>
        </form>
        <MenuDeleteDialog id={category.id} name={category.name} kind="category"/>
      </div>)}
    </section>
  </>;
}
