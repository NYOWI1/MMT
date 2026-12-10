begin;
alter table menu_items add column archived boolean not null default false,
 add column prep_minutes integer check(prep_minutes between 1 and 1440),
 add column creation_key uuid unique,
 add constraint archived_dish_unavailable check (not archived or not available);
create sequence menu_item_ids owned by menu_items.id;
select setval('menu_item_ids',greatest(9,coalesce(max(id),0))) from menu_items;
grant usage on sequence menu_item_ids to service_role;

create function mmt_create_dish(credential text, request_id uuid, dish_name text, category integer,
 price integer, description_in text, prep integer, photo text, available_in boolean)
returns integer language plpgsql as $$
declare created integer;
begin
 if (mmt_staff(credential)).role is distinct from 'admin' then raise exception 'Administrator required'; end if;
 if length(trim(dish_name)) not between 1 and 120 or length(description_in)>1000 then raise exception 'Invalid dish'; end if;
 insert into menu_items(id,creation_key,name,category_id,price_satang,description,prep_minutes,photo_path,available)
 values(nextval('menu_item_ids'),request_id,trim(dish_name),category,price,description_in,nullif(prep,0),nullif(photo,''),available_in)
 on conflict(creation_key) do nothing returning id into created;
 if created is null then select id into created from menu_items where creation_key=request_id; end if;
 return created;
end $$;

create function mmt_delete_dish(credential text, item integer) returns boolean language plpgsql as $$
begin
 if (mmt_staff(credential)).role is distinct from 'admin' then raise exception 'Administrator required'; end if;
 update menu_items set archived=true,available=false where id=item and not archived;
 return found;
end $$;
revoke all on function mmt_create_dish(text,uuid,text,integer,integer,text,integer,text,boolean),mmt_delete_dish(text,integer) from public,anon,authenticated;
grant execute on function mmt_create_dish(text,uuid,text,integer,integer,text,integer,text,boolean),mmt_delete_dish(text,integer) to service_role;
create or replace function mmt_admin_menu(credential text) returns jsonb language plpgsql stable as $$
declare actor admin_users;
begin
 actor:=mmt_staff(credential);
 if actor.id is null then return null; end if;
 if actor.role<>'admin' then return jsonb_build_object('role',actor.role,'items','[]'::jsonb); end if;
 return jsonb_build_object('role',actor.role,'categories',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by id) from categories),'[]'::jsonb),'items',coalesce((
   select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'price',m.price_satang,
     'category',c.name,'available',m.available) order by m.id)
   from menu_items m join categories c on c.id=m.category_id where not m.archived),'[]'::jsonb));
end $$;

create or replace function mmt_set_availability(credential text, item integer, available_in boolean)
returns boolean language plpgsql as $$
begin
 if (mmt_staff(credential)).role is distinct from 'admin' then raise exception 'Administrator required'; end if;
 update menu_items set available=available_in where id=item and not archived;
 return found;
end $$;
create or replace function mmt_order_state(q uuid, credential text) returns jsonb language plpgsql stable as $$
declare g customers;
begin
 g:=mmt_guest(q,credential); if g.id is null then return null; end if;
 return jsonb_build_object('guest',g.id,'name',g.name,'table',mmt_table(q),
 'menu',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'description',m.description,'price',m.price_satang,'photo',m.photo_path,'category',c.name,'available',m.available,'archived',m.archived) order by m.id) from menu_items m join categories c on c.id=m.category_id where not m.archived or exists(select 1 from cart_items a join customers owner on owner.id=a.customer_id where owner.session_id=g.session_id and a.item_id=m.id)),'[]'::jsonb),
 'members',(select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'items',coalesce((select jsonb_agg(jsonb_build_object('id',a.item_id,'qty',a.quantity,'note',a.note) order by a.item_id,a.note) from cart_items a where a.customer_id=c.id),'[]'::jsonb)) order by c.name,c.id) from customers c where c.session_id=g.session_id),
 'orders',coalesce((select jsonb_agg(jsonb_build_object('number',o.number,'status',o.status,'time',o.created_at,'items',(select jsonb_agg(jsonb_build_object('name',i.name,'qty',i.quantity,'price',i.unit_satang,'note',i.note) order by i.item_id,i.note) from order_items i where i.order_id=o.id)) order by o.number desc) from orders o where o.customer_id=g.id),'[]'::jsonb));
end $$;

do $$ begin
 if to_regclass('storage.buckets') is not null then
   insert into storage.buckets(id,name,public) values('menu-images','menu-images',true) on conflict(id) do nothing;
 end if;
end $$;
commit;
