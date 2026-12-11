begin;
alter table categories add column archived boolean not null default false;
alter table categories drop constraint categories_name_key;
drop index categories_normalized_name;
create unique index categories_normalized_name on categories(lower(btrim(name))) where not archived;

create function mmt_delete_category(credential text, category_in integer)
returns text language plpgsql as $$
begin
  if (mmt_staff(credential)).role is distinct from 'admin' then
    raise exception 'Administrator required';
  end if;
  perform 1 from categories where id=category_in and not archived for update;
  if not found then return 'missing'; end if;
  if exists(select 1 from menu_items where category_id=category_in and not archived) then
    return 'in-use';
  end if;
  update categories set archived=true,enabled=false where id=category_in;
  return 'deleted';
end $$;
revoke all on function mmt_delete_category(text,integer) from public,anon,authenticated;
grant execute on function mmt_delete_category(text,integer) to service_role;

create function mmt_require_active_category() returns trigger language plpgsql as $$
begin
  perform 1 from categories where id=new.category_id and not archived for share;
  if not found then raise exception 'Category no longer exists' using errcode='23503'; end if;
  return new;
end $$;
revoke all on function mmt_require_active_category() from public,anon,authenticated;
grant execute on function mmt_require_active_category() to service_role;
create trigger menu_item_active_category before insert or update of category_id on menu_items
for each row execute function mmt_require_active_category();

create or replace function mmt_move_category(credential text, category_in integer, direction integer)
returns text language plpgsql as $$
declare current_position integer; neighbor categories;
begin
  if (mmt_staff(credential)).role is distinct from 'admin' then
    raise exception 'Administrator required';
  end if;
  if direction is null or direction not in (-1,1) then raise exception 'Invalid direction'; end if;
  lock table categories in share row exclusive mode;
  select coalesce(sort_order,id) into current_position from categories where id=category_in and not archived;
  if not found then return 'missing'; end if;
  select * into neighbor from categories
  where not archived and direction::bigint * (coalesce(sort_order,id)::bigint - current_position) > 0
  order by direction::bigint * coalesce(sort_order,id) limit 1;
  if not found then return 'boundary'; end if;
  update categories
  set sort_order=case when id=category_in then coalesce(neighbor.sort_order,neighbor.id) else current_position end
  where id in (category_in,neighbor.id);
  return 'moved';
end $$;
create or replace function mmt_admin_menu(credential text) returns jsonb language plpgsql stable as $$
declare actor admin_users;
begin
 actor:=mmt_staff(credential);
 if actor.id is null then return null; end if;
 if actor.role<>'admin' then return jsonb_build_object('role',actor.role,'items','[]'::jsonb); end if;
 return jsonb_build_object('role',actor.role,'categories',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'enabled',enabled) order by coalesce(sort_order,id),id) from categories where not archived),'[]'::jsonb),'items',coalesce((
   select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'price',m.price_satang,
     'category',c.name,'categoryId',m.category_id,'description',m.description,'photo',m.photo_path,'prepMinutes',m.prep_minutes,'available',m.available) order by m.id)
   from menu_items m join categories c on c.id=m.category_id where not m.archived),'[]'::jsonb));
end $$;

create or replace function mmt_save_category(credential text, category_in integer, name_in text)
returns text language plpgsql as $$
begin
  if (mmt_staff(credential)).role is distinct from 'admin' then
    raise exception 'Administrator required';
  end if;
  if name_in is null or length(btrim(name_in)) not between 1 and 80 then
    return 'invalid';
  end if;
  if category_in = 0 then
    insert into categories(id, name) values(nextval('menu_category_ids'), btrim(name_in));
  else
    update categories set name=btrim(name_in) where id=category_in and not archived;
    if not found then return 'missing'; end if;
  end if;
  return 'saved';
exception when unique_violation then
  return 'duplicate';
end $$;

create or replace function mmt_set_category_enabled(credential text, category_in integer, enabled_in boolean)
returns boolean language plpgsql as $$
begin
  if (mmt_staff(credential)).role is distinct from 'admin' then
    raise exception 'Administrator required';
  end if;
  update categories set enabled=enabled_in where id=category_in and not archived;
  return found;
end $$;
commit;
