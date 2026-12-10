begin;
create function mmt_staff_orders(credential text) returns jsonb language plpgsql stable as $$
declare actor admin_users;
begin
 actor:=mmt_staff(credential);
 if actor.id is null then return null; end if;
 if actor.role='kitchen' then return jsonb_build_object('role',actor.role,'tables','[]'::jsonb); end if;
 return jsonb_build_object('role',actor.role,'tables',coalesce((
   select jsonb_agg(to_jsonb(summary) order by latest desc,number) from (
     select t.number,count(distinct o.id) as orders,sum(i.quantity::bigint*i.unit_satang) as total,
       max(o.created_at) as latest,(array_agg(o.status order by o.created_at desc,o.number desc))[1] as stage,
       case when bool_and(b.status is not distinct from 'Paid') then 'Paid'
            when bool_or(b.status='Paid') then 'Part paid' else 'Unpaid' end as payment
     from table_sessions s join restaurant_tables t on t.id=s.table_id
     join customers c on c.session_id=s.id join orders o on o.customer_id=c.id
     join order_items i on i.order_id=o.id left join bills b on b.number=o.bill_number
     where s.closed_at is null and t.enabled group by t.number
   ) summary),'[]'::jsonb));
end $$;
revoke all on function mmt_staff_orders(text) from public,anon,authenticated;
grant execute on function mmt_staff_orders(text) to service_role;
commit;
