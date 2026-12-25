-- Rollback-only, no real visitor or message.
begin;
do $test$
declare a uuid;org uuid;z jsonb;d jsonb;pair jsonb;b1 jsonb;b2 jsonb;
begin
 select id into a from auth.users order by id limit 1;
 if a is null then raise exception 'Need 1 test identity';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 org:=(public.visitor_action('create_org',null,'{"name":"Synthetic Options Tenant","display_name":"Guard"}')->>'id')::uuid;
 d:=public.visitor_action('dashboard',org);
 if d->'org'->>'record_name'<>'true' or d->'org'->>'crop_portrait'<>'true' then raise exception 'Defaults wrong';end if;
 perform public.visitor_action('service_update',org,'{"auto_print":"true","require_recipient":"false","record_name":"false","crop_portrait":"false"}');
 perform public.visitor_action('service_update',org,'{"auto_print":"false","require_recipient":"false"}');
 d:=public.visitor_action('dashboard',org);
 if d->'org'->>'record_name'<>'false' or d->'org'->>'crop_portrait'<>'false' then raise exception 'Old clients must not reset the options';end if;
 for i in 1..2 loop
  z:=public.visitor_action('checkin',org,jsonb_build_object('request_id',gen_random_uuid(),'visitor_name','Synthetic Secret Name','purpose','Test','source','OCR','auto',true));
  if z->>'duplicate' is not null then raise exception 'Unnamed visitors must not block each other';end if;
 end loop;
 pair:=public.visitor_bridge_manage('pair',org,'{}');
 b1:=public.visitor_bridge(pair->>'token','checkin',jsonb_build_object('visitor_name','Synthetic Secret Name','request_id',gen_random_uuid()));
 b2:=public.visitor_bridge(pair->>'token','checkin',jsonb_build_object('visitor_name','Synthetic Secret Name','request_id',gen_random_uuid()));
 if b2->>'duplicate' is not null or b1->>'id'=b2->>'id' then raise exception 'Bridge must not block unnamed visitors';end if;
 if exists(select 1 from visitor_private.visits where org_id=org and visitor_name<>'ไม่ระบุชื่อ') then raise exception 'A name was recorded';end if;
end
$test$;
rollback;
select 'PASS: names not recorded when disabled, options persist, no false duplicates' as result;
