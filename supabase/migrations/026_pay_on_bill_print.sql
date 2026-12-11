begin;
create function mmt_pay_printed_bill(credential text, session_in uuid, guest_in text,
 expected_orders text, method_in text) returns jsonb language plpgsql as $$
declare
 actor admin_users; guest_id uuid := nullif(guest_in,'')::uuid;
 anchor uuid; order_ids uuid[]; order_numbers text; amount bigint; payment uuid;
 bill_numbers integer[];
begin
 actor:=mmt_staff(credential);
 if actor.role is distinct from 'admin' then raise exception 'Administrator required'; end if;
 if method_in is null or method_in not in ('Cash','Scan') then raise exception 'Invalid payment method'; end if;
 perform 1 from table_sessions where id=session_in and closed_at is null for update;
 if not found then return null; end if;

 select array_agg(o.id),string_agg(o.number::text,',' order by o.number)
 into order_ids,order_numbers
 from orders o join customers c on c.id=o.customer_id left join bills b on b.number=o.bill_number
 where c.session_id=session_in and (guest_id is null or c.id=guest_id) and b.status is distinct from 'Paid';
 if order_numbers is null or order_numbers is distinct from expected_orders then return null; end if;

 -- A previously issued combined bill must be settled as a whole.
 if guest_id is not null and exists (
   select 1 from orders o join bills b on b.number=o.bill_number
   where o.id=any(order_ids) and b.customer_id is null and exists(
     select 1 from orders other where other.bill_number=b.number and other.customer_id<>guest_id
   )
 ) then return jsonb_build_object('combinedRequired',true); end if;

 select customer_id into anchor from orders where id=any(order_ids) limit 1;
 perform mmt_issue_bill(credential,anchor,guest_id is null);
 select array_agg(distinct bill_number) into bill_numbers from orders where id=any(order_ids);
 select sum(total_satang) into amount from bills where number=any(bill_numbers);

 insert into payments(session_id,received_by,amount_satang,method)
 values(session_in,actor.id,amount,method_in) returning id into payment;
 update bills set status='Paid',payment_id=payment where number=any(bill_numbers);
 return jsonb_build_object('numbers',bill_numbers,'method',method_in);
end $$;
revoke all on function mmt_pay_printed_bill(text,uuid,text,text,text) from public,anon,authenticated;
grant execute on function mmt_pay_printed_bill(text,uuid,text,text,text) to service_role;
commit;
