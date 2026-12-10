begin;
alter table cart_items add column note text not null default '' check(length(note)<=240);
alter table order_items add column note text not null default '' check(length(note)<=240);
alter table cart_items drop constraint cart_items_pkey, add primary key(customer_id,item_id,note);
alter table order_items drop constraint order_items_pkey, add primary key(order_id,item_id,note);
drop function mmt_adjust(uuid,text,int,int);
create or replace function mmt_state(q uuid, credential text) returns jsonb language plpgsql stable as $$
declare g customers;
begin
 g:=mmt_guest(q,credential); if g.id is null then return null; end if;
 return jsonb_build_object('guest',g.id,'name',g.name,'table',mmt_table(q),
 'menu',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'description',m.description,'price',m.price_satang,'photo',m.photo_path,'category',c.name,'available',m.available) order by m.id) from menu_items m join categories c on c.id=m.category_id),'[]'::jsonb),
 'members',(select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'items',coalesce((select jsonb_agg(jsonb_build_object('id',a.item_id,'qty',a.quantity,'note',a.note) order by a.item_id,a.note) from cart_items a where a.customer_id=c.id),'[]'::jsonb)) order by c.name,c.id) from customers c where c.session_id=g.session_id),
 'orders',coalesce((select jsonb_agg(jsonb_build_object('number',o.number,'status',o.status,'time',o.created_at,'items',(select jsonb_agg(jsonb_build_object('name',i.name,'qty',i.quantity,'price',i.unit_satang,'note',i.note) order by i.item_id,i.note) from order_items i where i.order_id=o.id)) order by o.number desc) from orders o where o.customer_id=g.id),'[]'::jsonb));
end $$;
create or replace function mmt_adjust(q uuid, credential text, item int, delta int, kitchen_note text default '') returns void language plpgsql as $$
declare g customers; qty int; normalized_note text := trim(coalesce(kitchen_note,''));
begin
 g:=mmt_guest(q,credential); if g.id is null then raise exception 'Session expired'; end if;
 perform 1 from table_sessions where id=g.session_id and closed_at is null for share;
 if not found then raise exception 'Session expired'; end if;
 perform 1 from customers where id=g.id for update;
 if length(normalized_note)>240 then raise exception 'Kitchen note is too long'; end if;
 if delta not in(-1,1) or delta is null then raise exception 'Invalid quantity'; end if;
 if delta=1 and not exists(select 1 from menu_items where id=item and available) then raise exception 'Dish unavailable'; end if;
 select quantity into qty from cart_items where customer_id=g.id and item_id=item and note=normalized_note;
 qty:=coalesce(qty,0)+delta;
 if qty<=0 then delete from cart_items where customer_id=g.id and item_id=item and note=normalized_note;
 elsif qty>99 then raise exception 'Maximum quantity is 99';
 else insert into cart_items(customer_id,item_id,quantity,note) values(g.id,item,qty,normalized_note) on conflict(customer_id,item_id,note) do update set quantity=excluded.quantity;
 end if;
end $$;
create or replace function mmt_place(q uuid, credential text, request_key uuid) returns bigint language plpgsql as $$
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
 insert into order_items(order_id,item_id,name,quantity,unit_satang,note) select placed.id,m.id,m.name,c.quantity,m.price_satang,c.note from cart_items c join menu_items m on m.id=c.item_id where c.customer_id=g.id;
 delete from cart_items where customer_id=g.id;
 return placed.number;
end $$;
revoke all on function mmt_adjust(uuid,text,int,int,text) from public,anon,authenticated;
grant execute on function mmt_adjust(uuid,text,int,int,text) to service_role;
commit;
