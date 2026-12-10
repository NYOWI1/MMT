import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { credential, rpc } from '../../../../lib/db';
import { Welcome } from '@/features/customer/welcome';
import { Ordering } from '@/features/customer/ordering';
export const dynamic = 'force-dynamic';
export default async function Table({
  params
}: {
  params: Promise<{ token: string; view?: string[] }>;
}) {
  const { token, view = [] } = await params;
  if (
    !z.uuid().safeParse(token).success ||
    view.length > 1 ||
    (view[0] && !['menu', 'cart', 'orders', 'service'].includes(view[0]))
  )
    notFound();
  const table = await rpc('mmt_table', { q: token });
  if (!table) notFound();
  const c = await credential(token);
  const state = c ? await rpc('mmt_state', { q: token, credential: c }) : null;
  if (!state) {
    if (view.length) redirect('/table/' + token);
    return <Welcome token={token} table={table} />;
  }
  if (!view.length) redirect('/table/' + token + '/menu');
  return <Ordering token={token} initial={state} view={view[0]} />;
}
