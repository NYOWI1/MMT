begin;
create or replace function mmt_bill_history(credential text, bill_in integer, order_in bigint, offset_in integer)
returns jsonb language plpgsql stable as $$
declare actor admin_users;
begin
  actor:=mmt_staff(credential);
  if actor.id is null then return null; end if;
  if actor.role not in ('admin','waiter') then
    return jsonb_build_object('role',actor.role,'bills','[]'::jsonb);
  end if;

  return jsonb_build_object('role',actor.role,'bills',coalesce((
    select jsonb_agg(jsonb_build_object(
      'number',b.number,'table',t.number,'guest',owner.name,'time',b.issued_at,
      'status',b.status,'paymentMethod',p.method,'total',b.total_satang,'closedAt',s.closed_at,
      'orders',coalesce((select jsonb_agg(o.number order by o.number) from orders o where o.bill_number=b.number),'[]'::jsonb)
    ) || case when bill_in>0 then jsonb_build_object('items',b.items) else '{}'::jsonb end
    order by b.number desc)
    from (
      select bills.* from bills
      where (bill_in=0 or number=bill_in)
        and (order_in=0 or exists(select 1 from orders o where o.number=order_in and o.bill_number=bills.number))
      order by number desc limit 26 offset greatest(offset_in,0)
    ) b
    join table_sessions s on s.id=b.session_id
    join restaurant_tables t on t.id=s.table_id
    left join payments p on p.id=b.payment_id
    left join customers owner on owner.id=b.customer_id
  ),'[]'::jsonb));
end $$;

create or replace function mmt_bills(credential text, anchor_guest uuid) returns jsonb language sql stable as $$
 select coalesce(jsonb_agg(bill || jsonb_build_object('paymentMethod',p.method,'orders',
   (select jsonb_agg(o.number order by o.number) from orders o where o.bill_number=(bill->>'number')::integer)
 ) order by position),'[]'::jsonb)
 from jsonb_array_elements(mmt_bill_snapshots(credential,anchor_guest)) with ordinality as snapshot(bill,position)
 left join bills b on b.number=(bill->>'number')::integer
 left join payments p on p.id=b.payment_id
$$;
commit;
