begin;
create table payments (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references table_sessions,
 received_by uuid not null references admin_users,
 received_at timestamptz not null default now(),
 amount_satang bigint not null check(amount_satang>=0),
 method text not null check(method in ('Cash','Scan'))
);
alter table payments enable row level security;
revoke all on payments from public,anon,authenticated;
grant insert,select on payments to service_role;
alter table bills add column payment_id uuid references payments;
grant update(status,payment_id) on bills to service_role;

create function mmt_confirm_payment(credential text, session_in uuid, method_in text,
 expected_amount bigint, latest_order bigint) returns boolean language plpgsql as $$
declare actor admin_users; anchor uuid; amount bigint; payment uuid;
begin
 actor:=mmt_staff(credential);
 if actor.role is distinct from 'admin' then raise exception 'Administrator required'; end if;
 if method_in is null or method_in not in ('Cash','Scan') then raise exception 'Invalid payment method'; end if;
 perform 1 from table_sessions where id=session_in and closed_at is null for update;
 if not found then return false; end if;
 select sum(i.unit_satang::bigint*i.quantity) into amount
 from customers c join orders o on o.customer_id=c.id join order_items i on i.order_id=o.id
 left join bills b on b.number=o.bill_number
 where c.session_id=session_in and b.status is distinct from 'Paid';
 if amount is null or amount is distinct from expected_amount then return false; end if;
 if latest_order is distinct from (select max(o.number) from orders o join customers c on c.id=o.customer_id where c.session_id=session_in) then return false; end if;
 select id into anchor from customers where session_id=session_in limit 1;
 perform mmt_issue_bill(credential,anchor,true);
 insert into payments(session_id,received_by,amount_satang,method)
 values(session_in,actor.id,amount,method_in) returning id into payment;
 update bills set status='Paid',payment_id=payment where session_id=session_in and status='Unpaid';
 return true;
end $$;
revoke all on function mmt_confirm_payment(text,uuid,text,bigint,bigint) from public,anon,authenticated;
grant execute on function mmt_confirm_payment(text,uuid,text,bigint,bigint) to service_role;
commit;
