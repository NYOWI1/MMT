'use server';

import {saveMenuPhoto} from './menu-photo';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { hash, rpc } from '@/lib/db';
import type { Ticket } from '@/lib/types';

const cookie = 'mmt_staff_session';

export async function signIn(_: string, fields: FormData) {
  const email = String(fields.get('email') ?? '').trim().toLowerCase();
  const password = String(fields.get('password') ?? '');
  const denied = 'Check your staff email and password, or ask your manager for access.';
  if (!z.email().safeParse(email).success || !password || password.length > 1024) return denied;

  let actor: string | undefined;
  if (process.env.NODE_ENV === 'development' && process.env.MMT_LOCAL_DB) {
    const staffEmail = 'staff@mmt.local';
    const saved = (await readFile('.local/staff-password', 'utf8')).trimEnd();
    const lines = saved.split(/\r?\n/);
    const localPassword = lines.length === 2 && lines[0] === staffEmail ? lines[1] : saved;
    if (email === staffEmail && localPassword && timingSafeEqual(Buffer.from(hash(localPassword)), Buffer.from(hash(password)))) {
      actor = '00000000-0000-4000-8000-000000000001';
    }
  } else {
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (!error) actor = data.user?.id;
  }
  if (!actor) return denied;
  const token = randomBytes(32).toString('hex');
  if (!await rpc('mmt_staff_login', {actor, credential: hash(token)})) return denied;
  (await cookies()).set(cookie, token, {httpOnly:true, sameSite:'lax', secure:process.env.NODE_ENV==='production', path:'/admin', maxAge:28800});
  redirect('/admin');
}

async function staffCredential() {
  const token = (await cookies()).get(cookie)?.value;
  if (!token) redirect('/admin/login');
  return hash(token);
}

export async function loadKitchen() {
  const board = await rpc('mmt_kitchen', {credential:await staffCredential()});
  if (!board) redirect('/admin/login');
  return board;
}

export async function advanceOrder(ticket:string, expected:Ticket['status']) {
  if (!z.uuid().safeParse(ticket).success) throw Error('Invalid order');
  return rpc('mmt_advance', {credential:await staffCredential(),ticket,expected});
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(cookie)?.value;
  if (token) await rpc('mmt_staff_logout',{credential:hash(token)});
  jar.set(cookie,'',{path:'/admin',maxAge:0});
  redirect('/admin/login');
}

export async function loadRequests() {
  const board = await rpc('mmt_service_board',{credential:await staffCredential()});
  if (!board) redirect('/admin/login');
  if (board.role==='kitchen') redirect('/admin/kitchen');
  return board;
}

export async function handleRequest(id:string,expected:string) {
  return rpc('mmt_handle_service',{
    credential:await staffCredential(),request_id:z.uuid().parse(id),
    expected:z.enum(['Pending','In progress']).parse(expected)
  });
}

export async function loadTables() {
  const board = await rpc('mmt_tables', {credential: await staffCredential()});
  if (!board) redirect('/admin/login');
  if (board.role === 'kitchen') redirect('/admin/kitchen');
  return board;
}

export async function loadBills(guest: string) {
  return rpc('mmt_bills', {credential: await staffCredential(), anchor_guest: z.uuid().parse(guest)});
}

export async function issueBill(table: number, anchor: string, fields: FormData) {
  const scope = fields.get('scope');
  const combined = scope === 'combined';
  const number = await rpc('mmt_issue_bill', {
    credential: await staffCredential(), anchor_guest: z.uuid().parse(combined ? anchor : scope), combined
  });
  const path = '/admin/tables?table=' + z.int().positive().parse(table);
  redirect(path + (number ? '&bill=' + number : '&view='+(combined?'combined':'individual')+'&billing=empty'));
}

export async function addTable(fields: FormData) {
  const parsed = z.coerce.number().int().min(1).max(2147483647).safeParse(fields.get('number'));
  if (!parsed.success) redirect('/admin/tables?view=add&error=number');
  const added = await rpc('mmt_add_table', {credential: await staffCredential(), table_number: parsed.data});
  redirect(added ? '/admin/tables?table=' + parsed.data : '/admin/tables?view=add&error=exists');
}

export async function payPrintedBill(session:string, guest:string, orders:string, method:string) {
  return rpc('mmt_pay_printed_bill',{
    credential:await staffCredential(), session_in:z.uuid().parse(session),
    guest_in:guest ? z.uuid().parse(guest) : '',
    expected_orders:z.string().regex(/^\d+(,\d+)*$/).parse(orders),
    method_in:z.enum(['Cash','Scan']).parse(method)
  });
}

export async function closeTableSession(table:number, session:string) {
  const result=await rpc('mmt_close_session',{credential:await staffCredential(),session_in:z.uuid().parse(session)});
  redirect('/admin/tables?table='+z.int().positive().parse(table)+'&closure='+result);
}

export async function loadStaffOrders() {
  const board=await rpc('mmt_staff_orders',{credential:await staffCredential()});
  if (!board) redirect('/admin/login');
  if (board.role==='kitchen') redirect('/admin/kitchen');
  return board;
}

export async function loadAdminMenu() {
  const menu=await rpc('mmt_admin_menu',{credential:await staffCredential()});
  if (!menu) redirect('/admin/login');
  if (menu.role!=='admin') redirect('/admin/kitchen');
  return menu;
}

export async function setAvailability(item:number, available:boolean) {
  const saved=await rpc('mmt_set_availability',{
    credential:await staffCredential(), item:z.int().positive().parse(item), available_in:z.boolean().parse(available)
  });
  if (!saved) redirect('/admin/menu?error=missing');
  revalidatePath('/admin/menu');
}

export async function saveMenuItem(target:string|number, _:string, fields:FormData) {
  const menu=await loadAdminMenu();
  const parsed=z.object({
    name:z.string().trim().min(1).max(120),description:z.string().trim().max(1000),
    price:z.string().regex(/^\d+(\.\d{1,2})?$/).transform(v=>Math.round(Number(v)*100)).pipe(z.int().nonnegative().max(2147483647)),
    category:z.coerce.number().int().refine(id=>menu.categories.some(c=>c.id===id)),
    prep:z.coerce.number().int().min(0).max(1440),availability:z.enum(['available','unavailable'])
  }).safeParse(Object.fromEntries(fields));
  if(!parsed.success) return 'Check the dish name, price, category and preparation time.';
  const data=parsed.data;
  const file=fields.get('photo');
  let photo='';
  if(file instanceof File && file.size) {
    try { photo=await saveMenuPhoto(file); }
    catch(error){return error instanceof Error && /^Choose |^Could not save/.test(error.message)?error.message:'Could not process the photo.';}
  }
  const args = {credential:await staffCredential(), dish_name:data.name, description_in:data.description,
    price:data.price, category:data.category, prep:data.prep, photo, available_in:data.availability==='available'};
  const editing = typeof target==='number';
  if (editing) {
    const saved = await rpc('mmt_edit_dish',{...args,item:z.int().positive().parse(target)});
    if (!saved) redirect('/admin/menu?error=missing');
  } else {
    await rpc('mmt_create_dish',{...args,request_id:z.uuid().parse(target)});
  }
  revalidatePath('/admin/menu');
  redirect('/admin/menu?result='+(editing?'updated':'added'));
}

export async function deleteMenuItem(item:number) {
  const deleted=await rpc('mmt_delete_dish',{credential:await staffCredential(),item:z.int().positive().parse(item)});
  revalidatePath('/admin/menu');
  redirect(deleted?'/admin/menu?result=deleted':'/admin/menu?error=missing');
}

export async function saveMenuCategory(id:number, fields:FormData) {
  const category=z.int().nonnegative().parse(id);
  const name=z.string().trim().min(1).max(80).safeParse(fields.get('name'));
  const result=name.success ? await rpc('mmt_save_category',{
    credential:await staffCredential(), category_in:category, name_in:name.data
  }) : 'invalid';
  revalidatePath('/admin/menu');
  redirect('/admin/menu?view=categories&result='+result);
}

export async function moveMenuCategory(id:number, fields:FormData) {
  const direction=z.enum(['up','down']).parse(fields.get('direction'));
  const result=await rpc('mmt_move_category',{
    credential:await staffCredential(), category_in:z.int().positive().parse(id),
    direction:direction==='up' ? -1 : 1
  });
  revalidatePath('/admin/menu');
  redirect('/admin/menu?view=categories&result='+result);
}

export async function setCategoryEnabled(id:number, enabled:boolean) {
  const saved=await rpc('mmt_set_category_enabled',{
    credential:await staffCredential(),category_in:z.int().positive().parse(id),enabled_in:z.boolean().parse(enabled)
  });
  revalidatePath('/admin/menu');
  redirect('/admin/menu?view=categories&result='+(saved ? (enabled?'enabled':'disabled') : 'missing'));
}

export async function deleteMenuCategory(id:number) {
  const result=await rpc('mmt_delete_category',{
    credential:await staffCredential(),category_in:z.int().positive().parse(id)
  });
  revalidatePath('/admin/menu');
  redirect('/admin/menu?view=categories&result='+result);
}

export async function loadStaffReport(range:{from:string;to:string;period:'day'|'week'|'month'}) {
  const report=await rpc('mmt_staff_report',{
    credential:await staffCredential(),start_day:range.from,end_day:range.to,bucket_in:range.period
  });
  if (!report) redirect('/admin/kitchen');
  return report;
}

export async function loadStaffOverview() {
  const overview=await rpc('mmt_staff_overview',{credential:await staffCredential()});
  if (!overview) redirect('/admin/login');
  return overview;
}

export async function loadBillHistory({bill,order,offset,table,from,to,method}:{
  bill:number;order:number;offset:number;table:number;from:string;to:string;method:string
}) {
  const history=await rpc('mmt_bill_history',{
    credential:await staffCredential(),
    bill_in:z.int().min(0).max(2147483647).parse(bill),
    order_in:z.int().nonnegative().parse(order),
    offset_in:z.int().min(0).max(2147483647).parse(offset),
    table_in:z.int().min(0).max(2147483647).parse(table),
    from_in:z.union([z.literal(''),z.iso.date()]).parse(from),
    to_in:z.union([z.literal(''),z.iso.date()]).parse(to),
    method_in:z.enum(['','Cash','Scan']).parse(method)
  });
  if (!history) redirect('/admin/login');
  if (history.role==='kitchen') redirect('/admin/kitchen');
  return history;
}
