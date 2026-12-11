'use client';

import {useActionState, useId, useRef} from 'react';
import {Trash2} from 'lucide-react';
import {deleteMenuCategory,deleteMenuItem} from './actions';

export default function MenuDeleteDialog({id,name,kind='dish'}:{id:number;name:string;kind?:'dish'|'category'}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const title = useId();
  const description = useId();
  const [, submit, pending] = useActionState((kind==='category'?deleteMenuCategory:deleteMenuItem).bind(null,id), undefined);

  function open() {
    dialog.current?.showModal();
    cancel.current?.focus();
  }

  return <>
    <button ref={trigger} type="button" className="dish-delete-trigger" aria-label={'Delete '+name} aria-haspopup="dialog" onClick={open}>
      <Trash2 size={16} aria-hidden="true"/> Delete
    </button>
    <dialog ref={dialog} className="dish-delete-dialog" aria-labelledby={title} aria-describedby={description}
      onClose={()=>trigger.current?.focus()}
      onCancel={event=>{if (pending) event.preventDefault();}}>
      <div className="dish-delete-body">
        <span className="dish-delete-icon"><Trash2 size={20} aria-hidden="true"/></span>
        <h2 id={title}>Delete {name}?</h2>
        <p id={description}>{kind==='dish'?'This removes the dish from the menu. Past orders and bills keep their original details.':'Only categories without active dishes can be deleted.'}</p>
      </div>
      <form className="dish-delete-actions" action={submit}>
        <button ref={cancel} type="button" disabled={pending} onClick={()=>dialog.current?.close()}>Cancel</button>
        <button type="submit" className="confirm-dish-delete" disabled={pending}>{pending?'Deleting…':'Delete '+kind}</button>
      </form>
    </dialog>
  </>;
}
