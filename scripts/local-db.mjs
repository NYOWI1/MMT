import EmbeddedPostgres from 'embedded-postgres';
import postgres from 'postgres';
import {mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {randomBytes} from 'node:crypto';

export async function openDatabase(root,port){
 root=resolve(root);
 await mkdir(root,{recursive:true,mode:0o700});
 const pwFile=join(root,'db-password');
 try{await writeFile(pwFile,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600})}catch(e){if(e.code!=='EEXIST')throw e}
 const password=await readFile(pwFile,'utf8');
 const dir=join(root,'pg');
 const pg=new EmbeddedPostgres({databaseDir:dir,user:'postgres',password,port,authMethod:'scram-sha-256',postgresFlags:['-h','127.0.0.1','-k',root],onLog:()=>{},onError:()=>{}});
 try{await access(join(dir,'PG_VERSION'))}catch{await pg.initialise()}
 await pg.start();
 const url='postgres://postgres:'+password+'@127.0.0.1:'+port+'/postgres';
 const sql=postgres(url,{onnotice:()=>{}});
 try{
  if(!(await sql`select to_regclass('public.restaurant_tables') as table`)[0].table){
   for(const role of ['anon','authenticated','service_role']){
    if(!(await sql`select 1 from pg_roles where rolname=${role}`).length)await sql.unsafe('create role '+role+(role==='service_role'?' bypassrls':''));
   }
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/001_ordering.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  const [{installed}]=await sql`select exists(select 1 from information_schema.columns where table_schema='public' and table_name='cart_items' and column_name='note') as installed`;
  if(!installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/002_kitchen_notes.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  await prepareLocalStaff(sql,root);
  if(!(await sql`select to_regclass('public.service_requests') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/004_table_service.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_tables(text)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/005_tables.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regclass('public.bills') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/006_billing.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('mmt_add_table(text,integer)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/007_table_management.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_guest_state(uuid,text)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/008_group_orders.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regclass('public.payments') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/009_confirm_payment.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_bill_snapshots(text,uuid)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/010_bill_orders.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_close_session(text,uuid)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/011_close_session.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_staff_orders(text)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/012_staff_orders.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_admin_menu(text)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/013_menu_availability.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_delete_dish(text,integer)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/014_menu_items.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_edit_dish(text,integer,text,integer,integer,text,integer,text,boolean)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/015_edit_menu_items.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_save_category(text,integer,text)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/016_menu_categories.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_move_category(text,integer,integer)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/017_category_order.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_set_category_enabled(text,integer,boolean)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/018_category_availability.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_delete_category(text,integer)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/019_delete_menu_categories.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_staff_report(text,date,date,text)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/020_staff_reports.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_staff_overview(text)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/021_staff_overview.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_bill_history(text,integer,bigint,integer)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/022_bill_history.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select position('paymentMethod' in pg_get_functiondef('public.mmt_bill_history(text,integer,bigint,integer)'::regprocedure))>0 as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/023_bill_payment_method.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_bill_history(text,integer,bigint,integer,integer,text,text,text)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/024_bill_history_filters.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select position('bills.customer_id is null' in pg_get_functiondef('public.mmt_bill_history(text,integer,bigint,integer,integer,text,text,text)'::regprocedure))>0 as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/025_combined_bill_history.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  if(!(await sql`select to_regprocedure('public.mmt_pay_printed_bill(text,uuid,text,text,text)') as installed`)[0].installed){
   const migration=await sql.reserve();
   try{await migration.unsafe(await readFile(new URL('../supabase/migrations/026_pay_on_bill_print.sql',import.meta.url),'utf8'))}finally{migration.release()}
  }
  await sql.unsafe(await readFile(new URL('../supabase/seed.sql',import.meta.url),'utf8'));
  return {sql,url,close:async()=>{await sql.end();await pg.stop()}};
 }catch(e){await sql.end();await pg.stop();throw e}
}

export async function prepareLocalStaff(sql,root){
 if(!(await sql`select to_regclass('public.admin_users') as staff`)[0].staff){
  const conn=await sql.reserve();
  try{await conn.unsafe(await readFile(new URL('../supabase/migrations/003_staff_kitchen.sql',import.meta.url),'utf8'))}finally{conn.release()}
 }
 await sql`insert into admin_users(id,role) values('00000000-0000-4000-8000-000000000001','admin') on conflict do nothing`;
 try{await writeFile(join(root,'staff-password'),randomBytes(18).toString('base64url'),{flag:'wx',mode:0o600})}catch(e){if(e.code!=='EEXIST')throw e}
}
