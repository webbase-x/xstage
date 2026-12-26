-- VISITOR v2.6.0: a chip-card check-in keeps name and address (address visible to staff only).
-- Edits the live functions in place. Apply after visitor_v199_record_options.sql; safe to run twice.
begin;
alter table visitor_private.visits add column if not exists address text;
do $migrate$
declare def text; pair text[];
begin
 def:=pg_get_functiondef('visitor_private.action(text,uuid,jsonb)'::regprocedure);
 if position('then address end as address' in def)=0 then
  foreach pair slice 1 in array array[
   [$a$visitor_name,purpose,vehicle_plate,source,checked_in_at,$a$, $a$visitor_name,purpose,vehicle_plate,source,case when r in ('owner','admin','guard') then address end as address,checked_in_at,$a$],
   [$a$if not o.record_name then v_name:='ไม่ระบุชื่อ'; end if;$a$, $a$if not o.record_name and (source_value<>'SMARTCARD' or v_name='') then v_name:='ไม่ระบุชื่อ'; end if;$a$],
   [$a$if coalesce(p_data->>'auto','')='true' and o.record_name then$a$, $a$if coalesce(p_data->>'auto','')='true' and (o.record_name or (source_value='SMARTCARD' and v_name<>'ไม่ระบุชื่อ')) then$a$],
   [$a$return jsonb_build_object('id',v.id,'pass_no',v.pass_no);$a$, $a$if source_value='SMARTCARD' then
    update visitor_private.visits set address=(select case when t.a='' or visitor_private.has_identifier(t.a) then null else t.a end from (select visitor_private.safe_text(p_data->>'address',300) as a) t) where org_id=p_org and id=v.id and created_by=u;
  end if;
  return jsonb_build_object('id',v.id,'pass_no',v.pass_no);$a$]
  ] loop
   if position(pair[1] in def)=0 then raise exception 'action does not match; nothing changed: %',pair[1]; end if;
   def:=replace(def,pair[1],pair[2]);
  end loop;
  execute def;
 end if;
 def:=pg_get_functiondef('visitor_private.bridge(text,text,jsonb)'::regprocedure);
 if position('''address''' in def)=0 then
  foreach pair slice 1 in array array[
   [$a$if not o.record_name then name_value:='ไม่ระบุชื่อ'; end if;$a$, $a$if name_value='' then name_value:='ไม่ระบุชื่อ'; end if;$a$],
   [$a$and id<>rid and o.record_name order by$a$, $a$and id<>rid and name_value<>'ไม่ระบุชื่อ' order by$a$],
   [$a$'source','SMARTCARD','auto',true,$a$, $a$'source','SMARTCARD','address',p_data->>'address','auto',true,$a$]
  ] loop
   if position(pair[1] in def)=0 then raise exception 'bridge does not match; nothing changed: %',pair[1]; end if;
   def:=replace(def,pair[1],pair[2]);
  end loop;
  execute def;
 end if;
 def:=pg_get_functiondef('visitor_private.drive_service(text,uuid,jsonb)'::regprocedure);
 if position('''source''' in def)=0 then
  pair:=array[$a$then raise exception 'invalid_visit'; end if;$a$, $a$then raise exception 'invalid_visit'; end if;
  return (select jsonb_build_object('ok',true,'source',source) from visitor_private.visits where org_id=p_org and id=(p_data->>'visit_id')::uuid);$a$];
  if position(pair[1] in def)=0 then raise exception 'drive_service does not match; nothing changed'; end if;
  execute replace(def,pair[1],pair[2]);
 end if;
end
$migrate$;
commit;
