begin;
create table bills (
 number integer generated always as identity primary key,
 session_id uuid not null references table_sessions,
 customer_id uuid references customers,
 created_by uuid not null references admin_users,
 issued_at timestamptz not null default now(),
 status text not null default 'Unpaid' check(status in ('Unpaid','Paid')),
 items jsonb not null,
 total_satang bigint not null check(total_satang>=0)
);
create index bills_session on bills(session_id);
alter table orders add column bill_number integer references bills;
alter table bills enable row level security;
revoke all on bills from public,anon,authenticated;
grant select,insert on bills to service_role;
grant usage on sequence bills_number_seq to service_role;

create function mmt_issue_bill(credential text, anchor_guest uuid, combined boolean)
returns integer language plpgsql as $$
declare actor admin_users; sid uuid; order_ids uuid[]; lines jsonb; total bigint; issued integer;
begin
 actor:=mmt_staff(credential);
 if actor.id is null or actor.role not in ('admin','waiter') then raise exception 'Floor staff required'; end if;
 select s.id into sid from table_sessions s join customers c on c.session_id=s.id
 where c.id=anchor_guest and s.closed_at is null for update of s;
 if sid is null then raise exception 'Session closed'; end if;
 select array_agg(o.id) into order_ids from orders o join customers c on c.id=o.customer_id
 where c.session_id=sid and (combined or c.id=anchor_guest) and o.bill_number is null;
 if order_ids is null then return null; end if;
 select jsonb_agg(jsonb_build_object('guest',c.name,'name',i.name,'qty',i.quantity,'price',i.unit_satang)
 order by o.number,i.item_id,i.note),sum(i.quantity::bigint*i.unit_satang)
 into lines,total from order_items i join orders o on o.id=i.order_id join customers c on c.id=o.customer_id
 where o.id=any(order_ids);
 insert into bills(session_id,customer_id,created_by,items,total_satang)
 values(sid,case when not combined then anchor_guest end,actor.id,lines,total) returning number into issued;
 update orders set bill_number=issued where id=any(order_ids);
 return issued;
end $$;

create function mmt_bills(credential text, anchor_guest uuid) returns jsonb language sql stable as $$
 select coalesce(jsonb_agg(jsonb_build_object('number',b.number,'guest',owner.name,
 'time',b.issued_at,'status',b.status,'items',b.items,'total',b.total_satang) order by b.number desc),'[]'::jsonb)
 from bills b join customers anchor on anchor.session_id=b.session_id
 left join customers owner on owner.id=b.customer_id
 where anchor.id=anchor_guest and (mmt_staff(credential)).role in ('admin','waiter')
$$;
revoke all on function mmt_issue_bill(text,uuid,boolean),mmt_bills(text,uuid) from public,anon,authenticated;
grant execute on function mmt_issue_bill(text,uuid,boolean),mmt_bills(text,uuid) to service_role;
commit;
