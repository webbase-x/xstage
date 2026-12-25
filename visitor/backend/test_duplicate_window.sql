-- Rollback-only, no real visitor or message.
begin;
do $test$
declare a uuid;org uuid;d1 uuid;d2 uuid;first jsonb;z jsonb;
begin
 select id into a from auth.users order by id limit 1;
 if a is null then raise exception 'Need 1 test identity';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 org:=(public.visitor_action('create_org',null,'{"name":"Synthetic Duplicate Tenant","display_name":"Guard"}')->>'id')::uuid;
 d1:=(public.visitor_action('department_save',org,'{"name":"One"}')->>'id')::uuid;
 d2:=(public.visitor_action('department_save',org,'{"name":"Two"}')->>'id')::uuid;
 first:=public.visitor_action('checkin',org,jsonb_build_object('request_id',gen_random_uuid(),'department_id',d1,'visitor_name','Synthetic Visitor','purpose','Test','source','OCR','auto',true));
 update visitor_private.visits set checked_in_at=now()-interval '23 hours' where id=(first->>'id')::uuid;
 z:=public.visitor_action('checkin',org,jsonb_build_object('request_id',gen_random_uuid(),'department_id',d2,'visitor_name','Synthetic Visitor','purpose','Test','source','SMARTCARD','auto',true));
 if z->>'duplicate' is distinct from 'true' or z->>'id'<>first->>'id' then raise exception 'Scan within 24 hours not blocked';end if;
 z:=public.visitor_action('checkin',org,jsonb_build_object('request_id',gen_random_uuid(),'department_id',d2,'visitor_name','Synthetic Visitor','purpose','Test'));
 if z->>'duplicate' is not null then raise exception 'Manual entry must stay possible';end if;
 perform public.visitor_action('checkout',org,jsonb_build_object('pass_no',z->>'pass_no'));
 update visitor_private.visits set checked_in_at=now()-interval '25 hours' where id=(first->>'id')::uuid;
 z:=public.visitor_action('checkin',org,jsonb_build_object('request_id',gen_random_uuid(),'department_id',d1,'visitor_name','Synthetic Visitor','purpose','Test','source','OCR','auto',true));
 if z->>'duplicate' is not null then raise exception 'Old open visit must not block';end if;
 perform public.visitor_action('checkout',org,jsonb_build_object('pass_no',z->>'pass_no'));
 z:=public.visitor_action('checkin',org,jsonb_build_object('request_id',gen_random_uuid(),'department_id',d1,'visitor_name','Synthetic Visitor','purpose','Test','source','OCR','auto',true));
 if z->>'duplicate' is not null then raise exception 'Checked-out visitor must be accepted';end if;
end
$test$;
rollback;
select 'PASS: 24-hour duplicate rule for scans, manual entry unchanged' as result;
