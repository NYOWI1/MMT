begin;
create or replace function mmt_tables(credential text) returns jsonb language plpgsql stable as $$
declare actor admin_users;
begin
 actor := mmt_staff(credential);
 if actor.id is null then return null; end if;
 if actor.role='kitchen' then return jsonb_build_object('role',actor.role,'tables','[]'::jsonb); end if;
 return jsonb_build_object('role',actor.role,'tables',coalesce((
   select jsonb_agg(jsonb_build_object('number',t.number,'token',t.qr_token,'opened',s.started_at,'session',s.id,
     'guests',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,
       'orders',coalesce((select jsonb_agg(jsonb_build_object('number',o.number,'status',o.status,
         'items',(select jsonb_agg(jsonb_build_object('name',i.name,'qty',i.quantity,'price',i.unit_satang) order by i.item_id,i.note)
                  from order_items i where i.order_id=o.id)) order by o.number desc)
         from orders o where o.customer_id=c.id),'[]'::jsonb)) order by c.name,c.id)
       from customers c where c.session_id=s.id),'[]'::jsonb)) order by t.number)
   from restaurant_tables t left join table_sessions s on s.table_id=t.id and s.closed_at is null
   where t.enabled),'[]'::jsonb));
end $$;
revoke all on function mmt_tables(text) from public,anon,authenticated;
grant execute on function mmt_tables(text) to service_role;
create function mmt_add_table(credential text, table_number int) returns boolean language plpgsql as $$
begin
 if (mmt_staff(credential)).role is distinct from 'admin' then raise exception 'Administrator required'; end if;
 insert into restaurant_tables(number) values(table_number) on conflict(number) do nothing;
 return found;
end $$;
revoke all on function mmt_add_table(text,int) from public,anon,authenticated;
grant execute on function mmt_add_table(text,int) to service_role;
commit;
