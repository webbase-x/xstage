-- Rollback-only check of bridge privileges. Run after visitor_v180_bridge.sql.
begin;
do $$ begin
 assert has_function_privilege('anon','public.visitor_bridge(text,text,jsonb)','execute');
 assert not has_function_privilege('anon','visitor_private.action(text,uuid,jsonb)','execute');
 assert not has_function_privilege('anon','public.visitor_bridge_manage(text,uuid,jsonb)','execute');
 begin perform public.visitor_bridge(repeat('0',64),'config'); raise exception 'accepted'; exception when others then assert sqlerrm='bridge_unauthorized', sqlerrm; end;
end $$;
rollback;
