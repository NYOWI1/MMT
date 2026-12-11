begin;
alter table categories add column sort_order integer;

create function mmt_move_category(credential text, category_in integer, direction integer)
returns text language plpgsql as $$
declare current_position integer; neighbor categories;
begin
  if (mmt_staff(credential)).role is distinct from 'admin' then
    raise exception 'Administrator required';
  end if;
  if direction is null or direction not in (-1,1) then raise exception 'Invalid direction'; end if;
  lock table categories in share row exclusive mode;
  select coalesce(sort_order,id) into current_position from categories where id=category_in;
  if not found then return 'missing'; end if;
  select * into neighbor from categories
  where direction::bigint * (coalesce(sort_order,id)::bigint - current_position) > 0
  order by direction::bigint * coalesce(sort_order,id) limit 1;
  if not found then return 'boundary'; end if;
  update categories
  set sort_order=case when id=category_in then coalesce(neighbor.sort_order,neighbor.id) else current_position end
  where id in (category_in,neighbor.id);
  return 'moved';
end $$;
revoke all on function mmt_move_category(text,integer,integer) from public,anon,authenticated;
grant execute on function mmt_move_category(text,integer,integer) to service_role;

create or replace function mmt_admin_menu(credential text) returns jsonb language plpgsql stable as $$
declare actor admin_users;
begin
 actor:=mmt_staff(credential);
 if actor.id is null then return null; end if;
 if actor.role<>'admin' then return jsonb_build_object('role',actor.role,'items','[]'::jsonb); end if;
 return jsonb_build_object('role',actor.role,'categories',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by coalesce(sort_order,id),id) from categories),'[]'::jsonb),'items',coalesce((
   select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'price',m.price_satang,
     'category',c.name,'categoryId',m.category_id,'description',m.description,'photo',m.photo_path,'prepMinutes',m.prep_minutes,'available',m.available) order by m.id)
   from menu_items m join categories c on c.id=m.category_id where not m.archived),'[]'::jsonb));
end $$;

create or replace function mmt_order_state(q uuid, credential text) returns jsonb language plpgsql stable as $$
declare g customers;
begin
 g:=mmt_guest(q,credential); if g.id is null then return null; end if;
 return jsonb_build_object('guest',g.id,'name',g.name,'table',mmt_table(q),
 'menu',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'description',m.description,'price',m.price_satang,'photo',m.photo_path,'category',c.name,'available',m.available,'archived',m.archived) order by coalesce(c.sort_order,c.id), c.id, m.id) from menu_items m join categories c on c.id=m.category_id where not m.archived or exists(select 1 from cart_items a join customers owner on owner.id=a.customer_id where owner.session_id=g.session_id and a.item_id=m.id)),'[]'::jsonb),
 'members',(select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'items',coalesce((select jsonb_agg(jsonb_build_object('id',a.item_id,'qty',a.quantity,'note',a.note) order by a.item_id,a.note) from cart_items a where a.customer_id=c.id),'[]'::jsonb)) order by c.name,c.id) from customers c where c.session_id=g.session_id),
 'orders',coalesce((select jsonb_agg(jsonb_build_object('number',o.number,'status',o.status,'time',o.created_at,'items',(select jsonb_agg(jsonb_build_object('name',i.name,'qty',i.quantity,'price',i.unit_satang,'note',i.note) order by i.item_id,i.note) from order_items i where i.order_id=o.id)) order by o.number desc) from orders o where o.customer_id=g.id),'[]'::jsonb));
end $$;

commit;
