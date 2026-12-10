begin;
create table service_requests (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null references customers,
 kind text not null check(kind in ('Call waiter','Need spoon','Need fork','Need tissue','Need water','Need plate','Request bill','Other request')),
 message text not null default '' check(length(message)<=240),
 status text not null default 'Pending' check(status in ('Pending','In progress','Completed')),
 created_at timestamptz not null default now(),
 updated_by uuid references admin_users,
 completed_at timestamptz
);
create index service_requests_guest on service_requests(customer_id,created_at desc);
alter table service_requests enable row level security;
revoke all on service_requests from public,anon,authenticated;
grant select,insert,update on service_requests to service_role;

create function mmt_request_service(q uuid, credential text, kind_in text, message_in text) returns text language plpgsql as $$
declare guest customers; msg text:=trim(coalesce(message_in,''));
begin
 guest:=mmt_guest(q,credential);
 if guest.id is null then raise exception 'Session expired'; end if;
 perform 1 from table_sessions where id=guest.session_id and closed_at is null for share;
 if not found then raise exception 'Session expired'; end if;
 perform 1 from customers where id=guest.id for update;
 if exists(select 1 from service_requests where customer_id=guest.id and kind=kind_in and status<>'Completed') then
   return 'Already requested';
 end if;
 if exists(select 1 from service_requests where customer_id=guest.id and created_at>now()-interval '5 seconds') then
   return 'Please wait a few seconds before sending another request.';
 end if;
 if kind_in='Other request' and msg='' then raise exception 'Enter a message'; end if;
 insert into service_requests(customer_id,kind,message) values(guest.id,kind_in,msg);
 return 'Request sent';
end $$;

alter function mmt_state(uuid,text) rename to mmt_order_state;
create function mmt_state(q uuid,credential text) returns jsonb language sql stable as $$
 select s || jsonb_build_object('requests',coalesce((
 select jsonb_agg(jsonb_build_object('id',r.id,'kind',r.kind,'message',r.message,'status',r.status,'time',r.created_at) order by r.created_at desc)
 from service_requests r where r.customer_id=(s->>'guest')::uuid),'[]'::jsonb))
 from mmt_order_state(q,credential) s
$$;

create function mmt_service_board(credential text) returns jsonb language plpgsql stable as $$
declare actor admin_users;
begin
 actor:=mmt_staff(credential);
 if actor.id is null then return null; end if;
 if actor.role='kitchen' then return jsonb_build_object('role',actor.role,'requests','[]'::jsonb); end if;
 return jsonb_build_object('role',actor.role,'requests',coalesce((
 select jsonb_agg(jsonb_build_object('id',r.id,'kind',r.kind,'message',r.message,'status',r.status,'time',r.created_at,'table',t.number,'guest',c.name)
 order by r.created_at,r.id) from service_requests r join customers c on c.id=r.customer_id
 join table_sessions s on s.id=c.session_id join restaurant_tables t on t.id=s.table_id where s.closed_at is null),'[]'::jsonb));
end $$;

create function mmt_handle_service(credential text, request_id uuid, expected text) returns boolean language plpgsql as $$
declare actor admin_users;
begin
 actor:=mmt_staff(credential);
 if actor.id is null or actor.role not in ('admin','waiter') then raise exception 'Floor staff required'; end if;
 update service_requests r set status=case expected when 'Pending' then 'In progress' else 'Completed' end,
 updated_by=actor.id, completed_at=case when expected='In progress' then now() end
 where r.id=request_id and r.status=expected and expected in ('Pending','In progress') and exists(
 select 1 from customers c join table_sessions s on s.id=c.session_id where c.id=r.customer_id and s.closed_at is null);
 return found;
end $$;
revoke all on function mmt_request_service(uuid,text,text,text),mmt_state(uuid,text),mmt_service_board(text),mmt_handle_service(text,uuid,text) from public,anon,authenticated;
grant execute on function mmt_request_service(uuid,text,text,text),mmt_state(uuid,text),mmt_service_board(text),mmt_handle_service(text,uuid,text) to service_role;
commit;
