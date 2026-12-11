begin;
create sequence menu_category_ids owned by categories.id;
select setval('menu_category_ids', greatest(3, coalesce(max(id), 0))) from categories;
grant usage on sequence menu_category_ids to service_role;
create unique index categories_normalized_name on categories(lower(btrim(name)));

create function mmt_save_category(credential text, category_in integer, name_in text)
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
    update categories set name=btrim(name_in) where id=category_in;
    if not found then return 'missing'; end if;
  end if;
  return 'saved';
exception when unique_violation then
  return 'duplicate';
end $$;

revoke all on function mmt_save_category(text,integer,text) from public,anon,authenticated;
grant execute on function mmt_save_category(text,integer,text) to service_role;
commit;
