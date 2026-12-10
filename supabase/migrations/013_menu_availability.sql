begin;
create function mmt_admin_menu(credential text) returns jsonb language plpgsql stable as $$
declare actor admin_users;
begin
 actor:=mmt_staff(credential);
 if actor.id is null then return null; end if;
 if actor.role<>'admin' then return jsonb_build_object('role',actor.role,'items','[]'::jsonb); end if;
 return jsonb_build_object('role',actor.role,'items',coalesce((
   select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'price',m.price_satang,
     'category',c.name,'available',m.available) order by m.id)
   from menu_items m join categories c on c.id=m.category_id),'[]'::jsonb));
end $$;

create function mmt_set_availability(credential text, item integer, available_in boolean)
returns boolean language plpgsql as $$
begin
 if (mmt_staff(credential)).role is distinct from 'admin' then raise exception 'Administrator required'; end if;
 update menu_items set available=available_in where id=item;
 return found;
end $$;
revoke all on function mmt_admin_menu(text),mmt_set_availability(text,integer,boolean) from public,anon,authenticated;
grant execute on function mmt_admin_menu(text),mmt_set_availability(text,integer,boolean) to service_role;
commit;
