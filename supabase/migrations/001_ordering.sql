begin;
create table restaurant_tables (
 id uuid primary key default gen_random_uuid(), number int unique not null check(number>0),
 qr_token uuid not null unique default gen_random_uuid(), enabled boolean not null default true
);
create table table_sessions (
 id uuid primary key default gen_random_uuid(), table_id uuid not null references restaurant_tables,
 started_at timestamptz not null default now(), closed_at timestamptz
);
create unique index one_active_session on table_sessions(table_id) where closed_at is null;
create table customers (
 id uuid primary key default gen_random_uuid(), session_id uuid not null references table_sessions,
 name text not null check(length(trim(name)) between 1 and 48), credential_hash text not null unique
);
create table categories (id int primary key, name text unique not null);
create table menu_items (
 id int primary key, category_id int not null references categories, name text not null,
 description text not null, price_satang int not null check(price_satang>=0),
 photo_path text, available boolean not null default true
);
create table cart_items (
 customer_id uuid references customers, item_id int references menu_items,
 quantity int not null check(quantity between 1 and 99), primary key(customer_id,item_id)
);
create table orders (
 id uuid primary key default gen_random_uuid(), number bigint generated always as identity unique,
 customer_id uuid not null references customers, request_id uuid not null, created_at timestamptz not null default now(),
 status text not null default 'Received' check(status in ('Received','Preparing','Ready to serve','Served')),
 unique(customer_id,request_id)
);
create table order_items (
 order_id uuid references orders, item_id int references menu_items, name text not null,
 quantity int not null check(quantity>0), unit_satang int not null check(unit_satang>=0), primary key(order_id,item_id)
);
create index on customers(session_id);
create index on orders(customer_id);
-- All guest operations pass through the server. No browser role has direct access.
do $$ declare t text; begin
 foreach t in array array['restaurant_tables','table_sessions','customers','categories','menu_items','cart_items','orders','order_items'] loop
 execute format('alter table %I enable row level security', t);
 execute format('revoke all on %I from public, anon, authenticated', t);
 end loop;
end $$;
create function mmt_table(q uuid) returns int language sql stable as $$
 select number from restaurant_tables where qr_token=q and enabled
$$;
create function mmt_join(q uuid, guest_name text, credential text) returns void language plpgsql as $$
declare tid uuid; sid uuid;
begin
 select id into strict tid from restaurant_tables where qr_token=q and enabled for update;
 insert into table_sessions(table_id) values(tid) on conflict do nothing;
 select id into strict sid from table_sessions where table_id=tid and closed_at is null;
 insert into customers(session_id,name,credential_hash) values(sid,trim(guest_name),credential);
end $$;
create function mmt_guest(q uuid, credential text) returns customers language sql stable as $$
 select c from customers c join table_sessions s on s.id=c.session_id join restaurant_tables t on t.id=s.table_id
 where c.credential_hash=credential and t.qr_token=q and t.enabled and s.closed_at is null
$$;
create function mmt_state(q uuid, credential text) returns jsonb language plpgsql stable as $$
declare g customers;
begin
 g:=mmt_guest(q,credential); if g.id is null then return null; end if;
 return jsonb_build_object('guest',g.id,'name',g.name,'table',mmt_table(q),
 'menu',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'description',m.description,'price',m.price_satang,'photo',m.photo_path,'category',c.name,'available',m.available) order by m.id) from menu_items m join categories c on c.id=m.category_id),'[]'::jsonb),
 'members',(select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'items',coalesce((select jsonb_agg(jsonb_build_object('id',a.item_id,'qty',a.quantity) order by a.item_id) from cart_items a where a.customer_id=c.id),'[]'::jsonb)) order by c.name,c.id) from customers c where c.session_id=g.session_id),
 'orders',coalesce((select jsonb_agg(jsonb_build_object('number',o.number,'status',o.status,'time',o.created_at,'items',(select jsonb_agg(jsonb_build_object('name',i.name,'qty',i.quantity,'price',i.unit_satang) order by i.item_id) from order_items i where i.order_id=o.id)) order by o.number desc) from orders o where o.customer_id=g.id),'[]'::jsonb));
end $$;
create function mmt_adjust(q uuid, credential text, item int, delta int) returns void language plpgsql as $$
declare g customers; qty int;
begin
 g:=mmt_guest(q,credential); if g.id is null then raise exception 'Session expired'; end if;
 perform 1 from table_sessions where id=g.session_id and closed_at is null for share;
 if not found then raise exception 'Session expired'; end if;
 perform 1 from customers where id=g.id for update;
 if delta not in(-1,1) or delta is null then raise exception 'Invalid quantity'; end if;
 if delta=1 and not exists(select 1 from menu_items where id=item and available) then raise exception 'Dish unavailable'; end if;
 select quantity into qty from cart_items where customer_id=g.id and item_id=item;
 qty:=coalesce(qty,0)+delta;
 if qty<=0 then delete from cart_items where customer_id=g.id and item_id=item;
 elsif qty>99 then raise exception 'Maximum quantity is 99';
 else insert into cart_items values(g.id,item,qty) on conflict(customer_id,item_id) do update set quantity=excluded.quantity;
 end if;
end $$;
create function mmt_place(q uuid, credential text, request_key uuid) returns bigint language plpgsql as $$
declare g customers; placed orders;
begin
 g:=mmt_guest(q,credential); if g.id is null then raise exception 'Session expired'; end if;
 perform 1 from table_sessions where id=g.session_id and closed_at is null for share;
 if not found then raise exception 'Session expired'; end if;
 perform 1 from customers where id=g.id for update;
 select * into placed from orders where customer_id=g.id and request_id=request_key;
 if found then return placed.number; end if;
 perform m.id from menu_items m join cart_items c on m.id=c.item_id where c.customer_id=g.id order by m.id for share of m;
 if not found then raise exception 'Your cart is empty'; end if;
 if exists(select 1 from cart_items c join menu_items m on m.id=c.item_id where c.customer_id=g.id and not m.available) then raise exception 'Remove unavailable dishes before submitting'; end if;
 insert into orders(customer_id,request_id) values(g.id,request_key) returning * into placed;
 insert into order_items select placed.id,m.id,m.name,c.quantity,m.price_satang from cart_items c join menu_items m on m.id=c.item_id where c.customer_id=g.id;
 delete from cart_items where customer_id=g.id;
 return placed.number;
end $$;
do $$ declare f regprocedure; begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname like 'mmt_%' loop
 execute format('revoke all on function %s from public, anon, authenticated',f);
 execute format('grant execute on function %s to service_role',f);
 end loop;
end $$;
grant select,insert,update,delete on restaurant_tables,table_sessions,customers,categories,menu_items,cart_items,orders,order_items to service_role;
grant usage,select on sequence orders_number_seq to service_role;
commit;
