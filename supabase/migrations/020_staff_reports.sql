begin;
create function mmt_staff_report(credential text, start_day date, end_day date, bucket_in text)
returns jsonb language plpgsql stable as $$
declare
  starts timestamptz := start_day::timestamp at time zone 'Asia/Bangkok';
  ends timestamptz := (end_day+1)::timestamp at time zone 'Asia/Bangkok';
begin
  if (mmt_staff(credential)).role is distinct from 'admin' then return null; end if;
  if start_day is null or end_day is null or end_day-start_day not between 0 and 365
     or bucket_in is null or bucket_in not in ('day','week','month') then
    raise exception 'Invalid report range';
  end if;

  return (
    with collected as (
      select * from payments where received_at>=starts and received_at<ends
    ), paid_orders as (
      select o.id from orders o join bills b on b.number=o.bill_number
      join collected p on p.id=b.payment_id where b.status='Paid'
    ), sold as (
      select i.name, c.name as category, i.quantity, i.quantity::bigint*i.unit_satang as amount
      from order_items i join paid_orders o on o.id=i.order_id
      join menu_items m on m.id=i.item_id join categories c on c.id=m.category_id
    ), placed as (
      select created_at from orders where created_at>=starts and created_at<ends
    ), periods as (
      select period::date as day from generate_series(
        date_trunc(bucket_in,start_day::timestamp),date_trunc(bucket_in,end_day::timestamp),
        ('1 '||bucket_in)::interval
      ) period
    ), receipts as (
      select date_trunc(bucket_in,received_at at time zone 'Asia/Bangkok')::date as day,
             sum(amount_satang) as amount
      from collected group by 1
    ), rows as (
      select 'sales' as metric, periods.day::text as label, null::bigint as count, coalesce(receipts.amount,0) as amount
      from periods left join receipts using(day)
      union all
      select 'items',name,sum(quantity),sum(amount) from sold group by name
      union all
      select 'categories',category,sum(quantity),sum(amount) from sold group by category
      union all
      select 'hours',to_char(created_at at time zone 'Asia/Bangkok','HH24":00"'),count(*),null from placed group by 2
      union all
      select 'tables','Table '||t.number,count(*),null from table_sessions s
      join restaurant_tables t on t.id=s.table_id where s.started_at>=starts and s.started_at<ends group by t.number
      union all
      select 'requests',kind||' · '||status,count(*),null from service_requests
      where created_at>=starts and created_at<ends group by kind,status
    )
    select jsonb_build_object(
      'sales',coalesce((select sum(amount_satang) from collected),0),
      'orders',(select count(*) from placed),
      'paidOrders',(select count(*) from paid_orders),
      'rows',coalesce((select jsonb_agg(to_jsonb(rows) order by metric,label) from rows),'[]'::jsonb)
    )
  );
end $$;
revoke all on function mmt_staff_report(text,date,date,text) from public,anon,authenticated;
grant execute on function mmt_staff_report(text,date,date,text) to service_role;
commit;
