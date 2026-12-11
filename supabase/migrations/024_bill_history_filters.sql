begin;
create function mmt_bill_history(credential text, bill_in integer, order_in bigint, offset_in integer, table_in integer, from_in text, to_in text, method_in text)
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
      join table_sessions session on session.id=bills.session_id
      join restaurant_tables dining_table on dining_table.id=session.table_id
      left join payments payment on payment.id=bills.payment_id
      where (bill_in=0 or bills.number=bill_in)
        and (order_in=0 or exists(select 1 from orders o where o.number=order_in and o.bill_number=bills.number))
        and (table_in=0 or dining_table.number=table_in)
        and (from_in='' or bills.issued_at >= (nullif(from_in,'')::date::timestamp at time zone 'Asia/Bangkok'))
        and (to_in='' or bills.issued_at < ((nullif(to_in,'')::date+1)::timestamp at time zone 'Asia/Bangkok'))
        and (method_in='' or (bills.status='Paid' and payment.method=method_in))
      order by bills.number desc limit 26 offset greatest(offset_in,0)
    ) b
    join table_sessions s on s.id=b.session_id
    join restaurant_tables t on t.id=s.table_id
    left join payments p on p.id=b.payment_id
    left join customers owner on owner.id=b.customer_id
  ),'[]'::jsonb));
end $$;

revoke all on function mmt_bill_history(text,integer,bigint,integer,integer,text,text,text) from public,anon,authenticated;
grant execute on function mmt_bill_history(text,integer,bigint,integer,integer,text,text,text) to service_role;
commit;
