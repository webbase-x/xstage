-- VISITOR v1.9.7: one duplicate rule for scanned entries. A person who is not yet checked out
-- is not registered again within 24 hours (the Bridge RPC already does this).
-- Edits only that rule inside the live visitor_private.action. Apply after v1.7.0; safe to run twice.
begin;
do $migrate$
declare
 def text:=pg_get_functiondef('visitor_private.action(text,uuid,jsonb)'::regprocedure);
 old_rule constant text:='x.visitor_name=v_name and x.recipient_name=recipient_value and x.department_id is not distinct from dep_id and x.checked_out_at is null and x.checked_in_at>clock_timestamp()-interval ''2 minutes''';
 new_rule constant text:='x.visitor_name=v_name and x.checked_out_at is null and x.checked_in_at>clock_timestamp()-interval ''24 hours''';
begin
 if position(new_rule in def)>0 then raise notice 'already applied'; return; end if;
 if position(old_rule in def)=0 then raise exception 'visitor_private.action does not match v1.7.0; nothing changed'; end if;
 execute replace(def,old_rule,new_rule);
end
$migrate$;
commit;
