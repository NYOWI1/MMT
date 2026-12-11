import 'server-only';
import postgres from 'postgres';
import {createClient} from '@supabase/supabase-js';
import {createHash} from 'node:crypto';
import {cookies} from 'next/headers';
import type {PrintPaymentResult, BillHistory, StaffOverview, StaffReport, AdminMenu, Bill, Kitchen, OrderState, ServiceBoard, StaffOrders, TableBoard} from './types';

const signatures = {
 mmt_pay_printed_bill:['credential','session_in','guest_in','expected_orders','method_in'],
 mmt_bill_history:['credential','bill_in','order_in','offset_in','table_in','from_in','to_in','method_in'],
 mmt_staff_overview:['credential'],
 mmt_staff_report:['credential','start_day','end_day','bucket_in'],
 mmt_delete_category:['credential','category_in'], mmt_set_category_enabled:['credential','category_in','enabled_in'],
 mmt_move_category:['credential','category_in','direction'], mmt_save_category:['credential','category_in','name_in'],
 mmt_edit_dish:['credential','item','dish_name','category','price','description_in','prep','photo','available_in'],
 mmt_create_dish:['credential','request_id','dish_name','category','price','description_in','prep','photo','available_in'], mmt_delete_dish:['credential','item'],
 mmt_admin_menu:['credential'], mmt_set_availability:['credential','item','available_in'],
 mmt_staff_orders:['credential'], mmt_close_session:['credential','session_in'], mmt_confirm_payment:['credential','session_in','method_in','expected_amount','latest_order'],
 mmt_issue_bill:['credential','anchor_guest','combined'], mmt_bills:['credential','anchor_guest'],
 mmt_add_table:['credential','table_number'], mmt_tables:['credential'], mmt_request_service:['q','credential','kind_in','message_in'], mmt_service_board:['credential'],
 mmt_handle_service:['credential','request_id','expected'],
 mmt_staff_login:['actor','credential'], mmt_staff_logout:['credential'],
 mmt_kitchen:['credential'], mmt_advance:['credential','ticket','expected'],
 mmt_table:['q'], mmt_join:['q','guest_name','credential'], mmt_state:['q','credential'],
 mmt_adjust:['q','credential','item','delta','kitchen_note'], mmt_place:['q','credential','request_key']
} as const;
type Result={mmt_pay_printed_bill:PrintPaymentResult;mmt_bill_history:BillHistory|null;mmt_staff_overview:StaffOverview|null;mmt_staff_report:StaffReport|null;mmt_delete_category:"deleted"|"in-use"|"missing";mmt_set_category_enabled:boolean;mmt_move_category:"moved"|"boundary"|"missing";mmt_save_category:"saved"|"invalid"|"missing"|"duplicate";mmt_edit_dish:boolean;mmt_create_dish:number;mmt_delete_dish:boolean;mmt_admin_menu:AdminMenu|null;mmt_set_availability:boolean;mmt_staff_orders:StaffOrders|null;mmt_close_session:"closed"|"payment"|"orders"|"requests";mmt_confirm_payment:boolean;mmt_add_table:boolean;mmt_issue_bill:number|null;mmt_bills:Bill[];mmt_tables:TableBoard|null;mmt_request_service:string;mmt_service_board:ServiceBoard|null;mmt_handle_service:boolean;mmt_staff_login:boolean;mmt_staff_logout:null;mmt_kitchen:Kitchen|null;mmt_advance:boolean;mmt_table:number|null;mmt_join:null;mmt_state:OrderState|null;mmt_adjust:null;mmt_place:number};
let local: ReturnType<typeof postgres>|undefined;
export async function rpc<K extends keyof Result>(name:K,args:Record<string,string|number|boolean>):Promise<Result[K]>{
 if(process.env.NODE_ENV==='development' && process.env.MMT_LOCAL_DB){
  local??=postgres(process.env.MMT_LOCAL_DB,{max:3});
  const keys=signatures[name];
  const rows=await local.unsafe('select public.'+name+'('+keys.map((_,i)=>'$'+(i+1)).join(',')+') as result',keys.map(k=>args[k]));
  return rows[0].result;
 }
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.SUPABASE_SECRET_KEY;
 if(!url||!key) throw Error('Supabase is not configured.');
 const {data,error}=await createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).rpc(name,args);
 if(error)throw Error(error.message);
 return data;
}
export const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
export const cookieName=(q:string)=>'mmt_guest_'+q;
export async function credential(q:string){const value=(await cookies()).get(cookieName(q))?.value;return value?hash(value):null;}
