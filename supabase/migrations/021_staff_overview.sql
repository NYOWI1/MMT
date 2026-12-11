begin;
create function mmt_staff_overview(credential text) returns jsonb language plpgsql stable as $$
declare
  actor admin_users;
  today date := (now() at time zone 'Asia/Bangkok')::date;
  result jsonb;
begin
  actor := mmt_staff(credential);
  if actor.id is null then return null; end if;

  result := jsonb_build_object('role',actor.role,'date',today,'activeOrders',(
    select count(*) from orders o join customers c on c.id=o.customer_id
    join table_sessions s on s.id=c.session_id
    where s.closed_at is null and o.status<>'Served'
  ));
  if actor.role <> 'kitchen' then
    result := result || jsonb_build_object(
      'tables',mmt_tables(credential)->'tables',
      'pendingRequests',(
        select count(*) from service_requests r join customers c on c.id=r.customer_id
        join table_sessions s on s.id=c.session_id where s.closed_at is null and r.status='Pending'
      )
    );
  end if;
  if actor.role = 'admin' then
    result := result || jsonb_build_object('sales',(
      select coalesce(sum(amount_satang),0) from payments
      where received_at >= (today::timestamp at time zone 'Asia/Bangkok')
        and received_at < ((today+1)::timestamp at time zone 'Asia/Bangkok')
    ));
  end if;
  return result;
end $$;
revoke all on function mmt_staff_overview(text) from public,anon,authenticated;
grant execute on function mmt_staff_overview(text) to service_role;
commit;
