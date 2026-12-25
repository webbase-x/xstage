-- VISITOR v1.9.9: per-organization choice not to record visitor names, and not to crop a portrait.
-- Edits the live functions in place. Apply after visitor_v197_duplicate_window.sql; safe to run twice.
begin;
alter table visitor_private.organizations
 add column if not exists record_name boolean not null default true,
 add column if not exists crop_portrait boolean not null default true;
do $migrate$
declare
 def text; pair text[];
begin
 def:=pg_get_functiondef('visitor_private.action(text,uuid,jsonb)'::regprocedure);
 if position('o.record_name' in def)=0 then
  foreach pair slice 1 in array array[
   [$a$'require_recipient',o.require_recipient),$a$, $a$'require_recipient',o.require_recipient,'record_name',o.record_name,'crop_portrait',o.crop_portrait),$a$],
   [$a$require_recipient=(p_data->>'require_recipient')::boolean,$a$, $a$require_recipient=(p_data->>'require_recipient')::boolean,record_name=coalesce((p_data->>'record_name')::boolean,record_name),crop_portrait=coalesce((p_data->>'crop_portrait')::boolean,crop_portrait),$a$],
   [$a$if v_name='' or purpose_value=''$a$, $a$if not o.record_name then v_name:='ไม่ระบุชื่อ'; end if;
  if v_name='' or purpose_value=''$a$],
   [$a$if coalesce(p_data->>'auto','')='true' then$a$, $a$if coalesce(p_data->>'auto','')='true' and o.record_name then$a$]
  ] loop
   if position(pair[1] in def)=0 then raise exception 'visitor_private.action does not match; nothing changed: %',pair[1]; end if;
   def:=replace(def,pair[1],pair[2]);
  end loop;
  execute def;
 end if;
 def:=pg_get_functiondef('visitor_private.bridge(text,text,jsonb)'::regprocedure);
 if position('o.record_name' in def)=0 then
  foreach pair slice 1 in array array[
   [$a$rid:=(p_data->>'request_id')::uuid;$a$, $a$rid:=(p_data->>'request_id')::uuid;
 if not o.record_name then name_value:='ไม่ระบุชื่อ'; end if;$a$],
   [$a$and id<>rid order by$a$, $a$and id<>rid and o.record_name order by$a$]
  ] loop
   if position(pair[1] in def)=0 then raise exception 'visitor_private.bridge does not match; nothing changed: %',pair[1]; end if;
   def:=replace(def,pair[1],pair[2]);
  end loop;
  execute def;
 end if;
end
$migrate$;
commit;
