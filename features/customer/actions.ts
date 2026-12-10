'use server';
import { serviceKinds } from '@/lib/types';
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { cookieName, credential, hash, rpc } from '@/lib/db';
export async function join(q: string, _: string, data: FormData) {
  const name = z.string().trim().min(1).max(48).safeParse(data.get('name'));
  if (!z.uuid().safeParse(q).success || !name.success)
    return 'Enter a name of 1–48 characters.';
  const existing = await credential(q);
  if (!existing || !(await rpc('mmt_state', { q, credential: existing }))) {
    const secret = randomBytes(32).toString('hex');
    await rpc('mmt_join', {
      q,
      guest_name: name.data,
      credential: hash(secret)
    });
    (await cookies()).set(cookieName(q), secret, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 86400
    });
  }
  redirect('/table/' + q + '/menu');
}
export async function refresh(q: string) {
  if (!z.uuid().safeParse(q).success) return null;
  const c = await credential(q);
  return c ? rpc('mmt_state', { q, credential: c }) : null;
}
export async function change(q: string, item: number, delta: number, note = '') {
  const valid = z
    .tuple([
      z.uuid(),
      z.int().positive(),
      z.union([z.literal(-1), z.literal(1)]),
      z.string().trim().max(240)
    ])
    .safeParse([q, item, delta, note]);
  const c = await credential(q);
  if (!valid.success || !c) throw Error('Invalid request');
  await rpc('mmt_adjust', { q, credential: c, item, delta, kitchen_note: valid.data[3] });
  return refresh(q);
}
export async function submit(q: string, key: string) {
  const c = await credential(q);
  if (!c || !z.uuid().safeParse(q).success || !z.uuid().safeParse(key).success)
    throw Error('Invalid request');
  await rpc('mmt_place', { q, credential: c, request_key: key });
  return refresh(q);
}

export async function requestService(q:string,kind:string,message:string) {
  const input = z.object({q:z.uuid(),kind:z.enum(serviceKinds),message:z.string().trim().max(240)}).parse({q,kind,message});
  const guest = await credential(q);
  if (!guest) redirect('/table/'+q);
  return rpc('mmt_request_service',{q:input.q,credential:guest,kind_in:input.kind,message_in:input.message});
}
