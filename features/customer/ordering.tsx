'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingCart, Check, Minus, Plus, Search, X } from 'lucide-react';
import { change, submit, refresh, requestService } from './actions';
import { money, type Dish, type OrderState } from '@/lib/types';

import { createOrderRequestId } from './order-request-id';
import TableService from './table-service';

import Header from './table-header';

export function Ordering({
  token,
  initial,
  view
}: {
  token: string;
  initial: OrderState;
  view: string;
}) {
  const [state, setState] = useState(initial),
    [cat, setCat] = useState<string|null>(null),
    [query, setQuery] = useState(''),
    [dish, setDish] = useState<Dish | null>(null),
    [note, setNote] = useState(''),
    [reviewing, setReviewing] = useState(false),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState('');
  const dialog = useRef<HTMLDialogElement>(null),
    writing = useRef(false),
    revision = useRef(0);
  const router = useRouter(),
    base = '/table/' + token;
  useEffect(() => {
    setState(initial);
  }, [initial]);
  useEffect(() => {
    if (dish) dialog.current?.showModal();
    else dialog.current?.close();
  }, [dish]);
  useEffect(() => {
    let live = true,
      reading = false;
    async function sync() {
      if (document.hidden || writing.current || reading) return;
      reading = true;
      const before = revision.current;
      try {
        const next = await refresh(token);
        if (live && before === revision.current) {
          if (next) setState(next);
          else router.replace(base);
        }
      } catch {
        /* Recheck on reconnect. */
      } finally {
        reading = false;
      }
    }
    const timer = setInterval(sync, 4000);
    window.addEventListener('online', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener('online', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [token, base, router]);
  async function mutate(
    work: () => Promise<OrderState | null>,
    success: () => void
  ) {
    if (writing.current) return;
    writing.current = true;
    revision.current++;
    setBusy(true);
    setMsg('');
    try {
      const next = await work();
      if (!next) {
        router.replace(base);
        return;
      }
      setState(next);
      success();
    } catch {
      setMsg(
        'Could not complete that change. Check your connection and current cart, then try again.'
      );
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  const menu = new Map(state.menu.map((d) => [d.id, d])),
    tabs = ['menu', 'cart', 'orders', 'service'],
    names = ['Menu', 'Table orders', 'My orders', 'Service'];
  const catalog = state.menu.filter(d => !d.archived);
  const categories = [...new Set(catalog.map(dish => dish.category))];
  const activeCategory = cat && categories.includes(cat) ? cat : null;
  const visible = catalog.filter(
    (d) =>
      (activeCategory === null || d.category === activeCategory) &&
      d.name.toLowerCase().includes(query.toLowerCase().trim())
  );
  const total = (items: { id: number; qty: number }[]) =>
    items.reduce((n, i) => n + (menu.get(i.id)?.price ?? 0) * i.qty, 0);
  const mine = state.members.find((m) => m.id === state.guest)!;
  const itemCount = mine.items.reduce((sum, item) => sum + item.qty, 0);
  const orderTotal = (order: OrderState['groupOrders'][number]) =>
    order.items.reduce((sum,item) => sum + item.qty * item.price, 0);
  const submitted = state.groupOrders.reduce((sum,order) => sum + orderTotal(order), 0);
  function place() {
    const storage = 'mmt-order:' + state.guest;
    void mutate(
      () => {
        const key = sessionStorage.getItem(storage) ?? createOrderRequestId();
        sessionStorage.setItem(storage, key);
        return submit(token, key);
      },
      () => {
        sessionStorage.removeItem(storage);
        setReviewing(false);
        router.push(base + '/orders');
      }
    );
  }
  return (
    <main className={'shell ordering view-' + view}>
      <Header table={state.table} name={state.name} />
      <h1>
        {view === 'menu'
          ? 'Our menu'
          : view === 'cart'
            ? 'Table orders'
            : view === 'service' ? 'Table service' : 'Your orders'}
      </h1>
      {view === 'service' && <p className='view-context'>What can we bring to table {String(state.table).padStart(2,'0')}?</p>}
      {view !== 'menu' && view !== 'service' && <p className="view-context">
        Table {String(state.table).padStart(2, '0')} · {view === 'cart' ? state.members.length + (state.members.length === 1 ? ' guest' : ' guests') : state.name}
      </p>}
      {view === 'menu' && (
        <>
          <label className='search'>
            <Search size={17} />
            <input
              aria-label='Search dishes'
              placeholder='Search dishes'
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className='chips'>
            {[null, ...categories].map((c) => (
              <button
                key={c === null ? 'all-categories' : 'category:'+c}
                aria-pressed={activeCategory === c}
                onClick={() => setCat(c)}
              >
                {c ?? 'All'}
              </button>
            ))}
          </div>
          <div className='section'>
            <h2>{activeCategory ?? 'All dishes'}</h2>
            <small>{visible.length} items</small>
          </div>
          <div className='grid'>
            {visible.map((d) => {
              const selectedQty = mine.items.reduce((sum,item) => sum + (item.id === d.id ? item.qty : 0), 0);
              const qty = mine.items.find(i => i.id === d.id && !i.note)?.qty ?? 0;
              const adjust = (delta: number) =>
                mutate(() => change(token, d.id, delta), () => {});
              return (
                <article className="dish" key={d.id}>
                  <button className="dish-details" onClick={() => {
                    setNote('');
                    setMsg('');
                    setDish(d);
                  }}>
                    {d.photo && <img src={d.photo} alt="" />}
                    {selectedQty > 0 && <span className="dish-count" aria-label={selectedQty+' selected'}>{selectedQty}</span>}
                    <b>{d.name}</b>
                  </button>
                  <div className="dish-controls">
                    <small>{money(d.price)}</small>
                    <div className="menu-quantity">
                      {qty > 0 && <>
                        <button aria-label={'Remove one ' + d.name} disabled={busy} onClick={() => adjust(-1)}>
                          <Minus size={15} />
                        </button>
                        <output aria-label={d.name + ' quantity'}>{qty}</output>
                      </>}
                      <button aria-label={'Add one ' + d.name} disabled={busy || !d.available || qty >= 99} onClick={() => adjust(1)}>
                        <Plus size={15} />
                      </button>
                    </div>
                  </div>
                  {!d.available && <small>Unavailable</small>}
                </article>
              );
            })}
          </div>
          {!visible.length && <p>No dishes match your search.</p>}
        </>
      )}
      {view === 'service' && <TableService requests={state.requests} busy={busy} send={async(kind,message)=>{
        let result='';
        await mutate(async()=>{
          result=await requestService(token,kind,message);
          return refresh(token);
        },()=>{});
        return result;
      }}/>}
      {view === 'cart' && (
        <>
          {!state.groupOrders.length && <p>No orders submitted for this table yet.</p>}
          {state.members.map((m) => {
            const orders = state.groupOrders.filter(order => order.guest === m.id);
            if (!orders.length) return null;
            const subtotal = orders.reduce((sum,order) => sum + orderTotal(order), 0);
            return (
            <section className='guest-section' key={m.id}>
              <h2>
                {m.name}
                {m.id === state.guest ? ' · You' : ''}
              </h2>
              {orders.map(order => <div key={order.number} className="submitted-order">
                <h3>Submitted · Order #{order.number}</h3><small>{order.status}</small>
                {order.items.map((item,index) => <div className="line" key={index}>
                  <span>{item.name} × {item.qty}</span><b>{money(item.price * item.qty)}</b>
                </div>)}
              </div>)}
              <div className='line'>
                <span>{m.id === state.guest ? 'Your subtotal' : m.name + '’s subtotal'}</span>
                <b>{money(subtotal)}</b>
              </div>
            </section>
          );})}
          <div className='line'>
            <h2>Table total</h2>
            <b>{money(submitted)}</b>
          </div>
        </>
      )}
      {view === 'orders' &&
        (state.orders.length ? (
          state.orders.map((o) => (
            <section className='order-record' key={o.number}>
              <div className="order-status">
                <small>Order #{o.number}</small>
                <h2>{o.status}</h2>
                <time dateTime={o.time}>
                {new Date(o.time).toLocaleTimeString('en-GB', {
                  timeZone: 'Asia/Bangkok',
                  hour: '2-digit',
                  minute: '2-digit'
                })}{' '}
                · Bangkok</time>
              </div>
              <h3>Order details</h3>
              {o.items.map((i, j) => (
                <div className='line' key={j}>
                  <span>
                    {i.name} × {i.qty}
                    {i.note && <small className="item-note">Kitchen note: {i.note}</small>}
                  </span>
                  <b>{money(i.price * i.qty)}</b>
                </div>
              ))}
              <div className="line"><span>Your total</span><b>{money(o.items.reduce((sum,item) => sum + item.price * item.qty, 0))}</b></div>
            </section>
          ))
        ) : (
          <p>Your submitted orders will appear here.</p>
        ))}
      <footer>
        {msg && <p role='status'>{msg}</p>}
        {view === 'menu' && itemCount > 0 && <div className="menu-checkout">
          {reviewing && <div className="draft-list" id="draft-items" aria-label="Your selected items">
            {mine.items.map(item => {
              const dish = menu.get(item.id)!;
              return <div className="line" key={JSON.stringify([item.id,item.note])}>
                <div><strong>{dish.name}</strong>{item.note && <small className="item-note">{item.note}</small>}
                  <small>{dish.available ? money(item.qty*dish.price) : 'Unavailable'}</small></div>
                <div className="stepper">
                  <button aria-label={'Remove one '+dish.name} disabled={busy} onClick={() => mutate(() => change(token,item.id,-1,item.note),()=>{})}><Minus size={15}/></button>
                  <span>{item.qty}</span>
                  <button aria-label={'Add one '+dish.name} disabled={busy || !dish.available || item.qty>=99} onClick={() => mutate(() => change(token,item.id,1,item.note),()=>{})}><Plus size={15}/></button>
                </div>
              </div>;
            })}
          </div>}
          <div className="checkout-bar">
            <button className="checkout-summary" aria-expanded={reviewing} aria-label={'Review '+itemCount+' selected items, '+money(total(mine.items))} onClick={() => setReviewing(!reviewing)}>
              <ShoppingCart size={21}/><span><small>{itemCount} {itemCount===1?'item':'items'}</small><strong>{money(total(mine.items))}</strong></span>
            </button>
            <button className="primary" disabled={busy || mine.items.some(item=>!menu.get(item.id)?.available)} onClick={place}>Submit my items</button>
          </div>
        </div>}
        <nav>
          {tabs.map((t, i) => (
            <Link
              aria-current={view === t ? 'page' : undefined}
              href={base + '/' + t}
              key={t}
            >
              {names[i]}
            </Link>
          ))}
        </nav>
      </footer>
      <dialog aria-labelledby="dish-title" ref={dialog} onCancel={() => setDish(null)}>
        <button
          aria-label='Close details'
          className='close'
          onClick={() => setDish(null)}
        >
          <X size={20} />
        </button>
        {dish && (
          <>
            {dish.photo && <img src={dish.photo} alt={dish.name} />}
            <h2 id="dish-title">{dish.name}</h2>
            <p>{dish.description}</p>
            <div className="line detail-price"><span>Unit price</span><b>{money(dish.price)}</b></div>
            <label className="note-label" htmlFor="kitchen-note">Kitchen note <span>(optional)</span></label>
            <textarea id="kitchen-note" rows={2} maxLength={240} placeholder="e.g. Less spicy, please" value={note} onChange={e => setNote(e.target.value)} />
            {msg && <p role='status'>{msg}</p>}
            <button
              className='primary'
              disabled={busy || !menu.get(dish.id)?.available}
              onClick={() =>
                mutate(
                  () => change(token, dish.id, 1, note),
                  () => {
                    setDish(null);
                    setMsg(dish.name + ' added to your cart.');
                  }
                )
              }
            >
              <Check size={16} />
              {dish.available
                ? 'Add to cart · ' + money(dish.price)
                : 'Unavailable'}
            </button>
          </>
        )}
      </dialog>
    </main>
  );
}
