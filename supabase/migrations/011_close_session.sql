begin;
create function mmt_close_session(credential text, session_in uuid) returns text language plpgsql as $$
begin
 if (mmt_staff(credential)).role is distinct from 'admin' then raise exception 'Administrator required'; end if;
 -- Serialize closing with a guest joining through the permanent table QR.
 perform t.id from restaurant_tables t join table_sessions s on s.table_id=t.id
 where s.id=session_in for update of t;
 perform id from table_sessions where id=session_in and closed_at is null for update;
 if not found then return 'closed'; end if;
 if exists(select 1 from customers c join orders o on o.customer_id=c.id
           left join bills b on b.number=o.bill_number
           where c.session_id=session_in and b.status is distinct from 'Paid') then return 'payment'; end if;
 if exists(select 1 from customers c join orders o on o.customer_id=c.id
           where c.session_id=session_in and o.status<>'Served') then return 'orders'; end if;
 if exists(select 1 from customers c join service_requests r on r.customer_id=c.id
           where c.session_id=session_in and r.status<>'Completed') then return 'requests'; end if;
 update table_sessions set closed_at=now() where id=session_in;
 return 'closed';
end $$;
revoke all on function mmt_close_session(text,uuid) from public,anon,authenticated;
grant execute on function mmt_close_session(text,uuid) to service_role;
commit;
