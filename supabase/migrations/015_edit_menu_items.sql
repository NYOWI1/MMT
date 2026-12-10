begin;
create or replace function mmt_admin_menu(credential text) returns jsonb language plpgsql stable as $$
declare actor admin_users;
begin
 actor:=mmt_staff(credential);
 if actor.id is null then return null; end if;
 if actor.role<>'admin' then return jsonb_build_object('role',actor.role,'items','[]'::jsonb); end if;
 return jsonb_build_object('role',actor.role,'categories',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by id) from categories),'[]'::jsonb),'items',coalesce((
   select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'price',m.price_satang,
     'category',c.name,'categoryId',m.category_id,'description',m.description,'photo',m.photo_path,'prepMinutes',m.prep_minutes,'available',m.available) order by m.id)
   from menu_items m join categories c on c.id=m.category_id where not m.archived),'[]'::jsonb));
end $$;

create function mmt_edit_dish(credential text, item integer, dish_name text, category integer,
 price integer, description_in text, prep integer, photo text, available_in boolean)
returns boolean language plpgsql as $$
begin
 if (mmt_staff(credential)).role is distinct from 'admin' then raise exception 'Administrator required'; end if;
 if length(trim(dish_name)) not between 1 and 120 or length(description_in)>1000 then raise exception 'Invalid dish'; end if;
 update menu_items
 set name=trim(dish_name), category_id=category, price_satang=price, description=description_in,
     prep_minutes=nullif(prep,0), photo_path=coalesce(nullif(photo,''),photo_path), available=available_in
 where id=item and not archived;
 return found;
end $$;
revoke all on function mmt_edit_dish(text,integer,text,integer,integer,text,integer,text,boolean) from public,anon,authenticated;
grant execute on function mmt_edit_dish(text,integer,text,integer,integer,text,integer,text,boolean) to service_role;
commit;
