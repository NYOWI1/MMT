begin;
alter function mmt_state(uuid,text) rename to mmt_guest_state;
create function mmt_state(q uuid,credential text) returns jsonb language sql stable as $$
 select state || jsonb_build_object('groupOrders',coalesce((
   select jsonb_agg(jsonb_build_object(
     'guest',o.customer_id,'number',o.number,'status',o.status,
     'items',(select jsonb_agg(jsonb_build_object('name',i.name,'qty',i.quantity,'price',i.unit_satang)
                               order by i.item_id,i.note) from order_items i where i.order_id=o.id)
   ) order by o.number desc)
   from customers viewer
   join customers member on member.session_id=viewer.session_id
   join orders o on o.customer_id=member.id
   where viewer.id=(state->>'guest')::uuid
 ),'[]'::jsonb))
 from mmt_guest_state(q,credential) state
$$;
revoke all on function mmt_state(uuid,text) from public,anon,authenticated;
grant execute on function mmt_state(uuid,text) to service_role;
commit;
