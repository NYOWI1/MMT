begin;
alter function mmt_bills(text,uuid) rename to mmt_bill_snapshots;
create function mmt_bills(credential text, anchor_guest uuid) returns jsonb language sql stable as $$
 select coalesce(jsonb_agg(bill || jsonb_build_object('orders',
   (select jsonb_agg(o.number order by o.number) from orders o where o.bill_number=(bill->>'number')::integer)
 ) order by position),'[]'::jsonb)
 from jsonb_array_elements(mmt_bill_snapshots(credential,anchor_guest)) with ordinality as snapshot(bill,position)
$$;
revoke all on function mmt_bills(text,uuid) from public,anon,authenticated;
grant execute on function mmt_bills(text,uuid) to service_role;
commit;
