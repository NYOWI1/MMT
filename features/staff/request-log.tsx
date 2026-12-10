'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ServiceBoard } from '@/lib/types';
import { handleRequest } from './actions';

export default function RequestLog({
  requests
}: {
  requests: ServiceBoard['requests'];
}) {
  const [filter, setFilter] = useState('All'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const router = useRouter();
  useEffect(() => {
    function refresh() {
      if (!document.hidden) router.refresh();
    }
    const timer = setInterval(refresh, 4000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router]);
  async function update(r: ServiceBoard['requests'][number]) {
    setBusy(true);
    setError('');
    try {
      await handleRequest(r.id, r.status);
      router.refresh();
    } catch {
      setError('Could not update this request. Try again.');
    } finally {
      setBusy(false);
    }
  }
  const rows = requests.filter((r) => filter === 'All' || r.status === filter);
  return (
    <section>
      <div className='section'>
        <h2>Request log</h2>
        <label>
          Status{' '}
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            {['All', 'Pending', 'In progress', 'Completed'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      {error && <p role='alert'>{error}</p>}
      {rows.length === 0 ? (
        <p className='queue-empty'>No requests to show.</p>
      ) : (
        <div className='request-list'>
          {rows.map((r) => (
            <article key={r.id}>
              <div>
                <b>Table {String(r.table).padStart(2, '0')}</b>
                <small>{r.guest}</small>
              </div>
              <div>
                <b>{r.kind}</b>
                {r.message && <small>{r.message}</small>}
              </div>
              <time dateTime={r.time}>
                {new Date(r.time).toLocaleTimeString('en-GB', {
                  timeZone: 'Asia/Bangkok',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </time>
              <span>{r.status}</span>
              {r.status !== 'Completed' && (
                <button
                  className='primary'
                  disabled={busy}
                  onClick={() => update(r)}
                >
                  {r.status === 'Pending'
                    ? 'Mark in progress'
                    : 'Mark completed'}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
