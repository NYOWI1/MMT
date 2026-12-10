'use client';
import { useEffect, useRef, useState } from 'react';
import { advanceOrder, loadKitchen } from './actions';
import type { Kitchen, Ticket } from '@/lib/types';

import StaffSidebar from './staff-sidebar';

const labels = {
  Received: 'Start preparing',
  Preparing: 'Mark ready to serve',
  'Ready to serve': 'Mark served'
};
const time = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Bangkok'
});

export default function Board({ initial }: { initial: Kitchen }) {
  const [board, setBoard] = useState(initial),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState('');
  const revision = useRef(0),
    writing = useRef(false);
  useEffect(() => {
    let live = true,
      reading = false;
    async function refresh() {
      if (document.hidden || reading || writing.current) return;
      const version = revision.current;
      reading = true;
      try {
        const data = await loadKitchen();
        if (live && version === revision.current) {
          setBoard(data);
          setMessage('');
        }
      } catch {
        if (live) setMessage('Could not refresh the queue. Reconnecting…');
      } finally {
        reading = false;
      }
    }
    const timer = setInterval(refresh, 4000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  async function advance(ticket: Ticket) {
    if (writing.current) return;
    revision.current++;
    writing.current = true;
    setPending(true);
    try {
      const updated = await advanceOrder(ticket.id, ticket.status);
      setBoard(await loadKitchen());
      setMessage(
        updated ? '' : 'Another staff member already updated this ticket.'
      );
    } catch {
      setMessage(
        'Could not update the order. Refresh the queue and try again.'
      );
    } finally {
      writing.current = false;
      setPending(false);
    }
  }
  return (
    <main className='staff-board'>
      <StaffSidebar role={board.role} active='kitchen' />
      <div className='kitchen-content'>
        <header>
          Myint Myat Thu Restaurant{' '}
          <span>
            {new Intl.DateTimeFormat('en-GB', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              timeZone: 'Asia/Bangkok'
            }).format(new Date())}
          </span>
        </header>
        <h1>Kitchen queue</h1>
        <p>Oldest order first, from left to right.</p>
        {message && <p role='status'>{message}</p>}
        {['Preparation queue', 'Ready to serve'].map((lane, index) => {
          const tickets = board.tickets.filter(
            (t) => (t.status === 'Ready to serve') === Boolean(index)
          );
          return (
            <section key={lane}>
              <h2>
                {lane} <small>{tickets.length}</small>
              </h2>
              {tickets.length === 0 ? (
                <p className='queue-empty'>
                  {index
                    ? 'No orders ready to serve.'
                    : 'No orders waiting for preparation.'}
                </p>
              ) : (
                <div className='ticket-grid'>
                  {tickets.map((t) => (
                    <article key={t.id} className='ticket'>
                      <div className='ticket-head'>
                        <div>
                          #{t.number}
                          <time dateTime={t.time}>
                            {time.format(new Date(t.time))}
                          </time>
                        </div>
                        <h3>Table {String(t.table).padStart(2, '0')}</h3>
                      </div>
                      <div className='ticket-body'>
                        <small>
                          {t.guest} · {t.status}
                        </small>
                        <ul>
                          {t.items.map((i, j) => (
                            <li key={j}>
                              <b>{i.qty} ×</b> {i.name}
                              {i.note && <p>{i.note}</p>}
                            </li>
                          ))}
                        </ul>
                        {(board.role === 'admin' ||
                          (index
                            ? board.role === 'waiter'
                            : board.role === 'kitchen')) && (
                          <button
                            className='primary'
                            disabled={pending}
                            onClick={() => advance(t)}
                          >
                            {labels[t.status]}
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}
