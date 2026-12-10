begin;
create table admin_users (
 id uuid primary key,
 role text not null check (role in ('admin','kitchen','waiter')),
 enabled boolean not null default true
);
create table staff_sessions (
 token_hash text primary key,
 staff_id uuid not null references admin_users,
 expires_at timestamptz not null default (now() + interval '8 hours')
);
create table order_status_history (
 id bigint generated always as identity primary key,
 order_id uuid not null references orders,
 staff_id uuid not null references admin_users,
 previous_status text not null, new_status text not null,
 changed_at timestamptz not null default now()
);
alter table admin_users enable row level security;
alter table staff_sessions enable row level security;
alter table order_status_history enable row level security;
revoke all on admin_users,staff_sessions,order_status_history from public,anon,authenticated;
grant select,insert,update,delete on admin_users,staff_sessions,order_status_history to service_role;
grant usage on sequence order_status_history_id_seq to service_role;

create function mmt_staff_login(actor uuid, credential text) returns boolean language plpgsql as $$
begin
 if not exists(select 1 from admin_users where id=actor and enabled) then return false; end if;
 delete from staff_sessions where expires_at <= now();
 insert into staff_sessions(token_hash,staff_id) values(credential,actor);
 return true;
end $$;
create function mmt_staff_logout(credential text) returns void language sql as $$
 delete from staff_sessions where token_hash=credential
$$;
create function mmt_staff(credential text) returns admin_users language sql stable as $$
 select a from staff_sessions s join admin_users a on a.id=s.staff_id
 where s.token_hash=credential and s.expires_at>now() and a.enabled
$$;
create function mmt_kitchen(credential text) returns jsonb language plpgsql stable as $$
declare actor admin_users;
begin
 actor:=mmt_staff(credential); if actor.id is null then return null; end if;
 return jsonb_build_object('role',actor.role,'tickets',coalesce((
 select jsonb_agg(jsonb_build_object('id',o.id,'number',o.number,'table',t.number,'guest',c.name,
 'status',o.status,'time',o.created_at,'items',(select jsonb_agg(jsonb_build_object(
 'name',i.name,'qty',i.quantity,'note',i.note) order by i.item_id,i.note) from order_items i where i.order_id=o.id))
 order by o.created_at,o.number)
 from orders o join customers c on c.id=o.customer_id join table_sessions s on s.id=c.session_id
 join restaurant_tables t on t.id=s.table_id where o.status<>'Served' and s.closed_at is null),'[]'::jsonb));
end $$;
create function mmt_advance(credential text, ticket uuid, expected text) returns boolean language plpgsql as $$
declare actor admin_users; target text;
begin
 actor:=mmt_staff(credential);
 if actor.id is null then raise exception 'Staff sign-in required'; end if;
 target:=case expected when 'Received' then 'Preparing' when 'Preparing' then 'Ready to serve' when 'Ready to serve' then 'Served' end;
 if target is null or (actor.role='waiter' and target<>'Served') or (actor.role='kitchen' and target='Served') then raise exception 'Action unavailable'; end if;
 update orders o set status=target where o.id=ticket and o.status=expected and exists(
 select 1 from customers c join table_sessions s on s.id=c.session_id where c.id=o.customer_id and s.closed_at is null);
 if not found then return false; end if;
 insert into order_status_history(order_id,staff_id,previous_status,new_status) values(ticket,actor.id,expected,target);
 return true;
end $$;
revoke all on function mmt_staff_login(uuid,text),mmt_staff_logout(text),mmt_staff(text),mmt_kitchen(text),mmt_advance(text,uuid,text) from public,anon,authenticated;
grant execute on function mmt_staff_login(uuid,text),mmt_staff_logout(text),mmt_staff(text),mmt_kitchen(text),mmt_advance(text,uuid,text) to service_role;
commit;
