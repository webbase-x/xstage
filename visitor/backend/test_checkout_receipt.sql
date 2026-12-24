-- Rollback-only: synthetic tenants, no notifications.
begin;
do $test$
declare a uuid;b uuid;c uuid;org uuid;org2 uuid;vid uuid:=gen_random_uuid();inv jsonb;z jsonb;receipt jsonb;pass text;blocked boolean;
begin
 select id into a from auth.users order by id limit 1;
 select id into b from auth.users order by id offset 1 limit 1;
 select id into c from auth.users order by id offset 2 limit 1;
 if c is null then raise exception 'Need 3 test identities';end if;
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 org:=(public.visitor_action('create_org',null,'{"name":"Synthetic Receipt Tenant","display_name":"Issuer A"}')->>'id')::uuid;
 org2:=(public.visitor_action('create_org',null,'{"name":"Synthetic Other Tenant","display_name":"Owner A"}')->>'id')::uuid;
 inv:=public.visitor_action('create_invite',org,'{"role":"guard"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 perform public.visitor_action('join',null,jsonb_build_object('token',inv->>'token','display_name','Exit Guard B'));
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 inv:=public.visitor_action('create_invite',org,'{"role":"member"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 perform public.visitor_action('join',null,jsonb_build_object('token',inv->>'token','display_name','Member C'));
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 z:=public.visitor_action('checkin',org,jsonb_build_object('request_id',vid,'recipient_id',c,'visitor_name','Synthetic Visitor','purpose','Test'));
 pass:=z->>'pass_no';
 z:=public.visitor_action('checkout',org2,jsonb_build_object('pass_no',pass));
 if z->>'status'<>'NOT_FOUND' or z->'visit'<>'null'::jsonb then raise exception 'Cross-tenant leak';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 blocked:=false;begin perform public.visitor_action('checkout',org,jsonb_build_object('pass_no',pass));exception when insufficient_privilege then blocked:=true;end;
 if not blocked then raise exception 'Unauthorized checkout';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 z:=public.visitor_action('checkout',org,jsonb_build_object('pass_no',pass));receipt:=z->'visit';
 if z->>'status'<>'CHECKED_OUT' or z->>'ok'<>'true' or receipt->>'visitor_name'<>'Synthetic Visitor' or receipt->>'issued_by_name'<>'Issuer A' or receipt->>'checked_out_by_name'<>'Exit Guard B' or receipt->>'checked_in_at' is null or receipt->>'checked_out_at' is null then raise exception 'Incomplete authoritative receipt';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 z:=public.visitor_action('checkout',org,jsonb_build_object('pass_no',pass));
 if z->>'status'<>'ALREADY_CHECKED_OUT' or z->>'ok'<>'false' or z->'visit'<>receipt then raise exception 'Duplicate mutated checkout receipt';end if;
 z:=public.visitor_action('checkout',org,jsonb_build_object('pass_no','0000000000'));if z->>'status'<>'NOT_FOUND' or z->'visit'<>'null'::jsonb then raise exception 'Missing pass not distinguished';end if;
 execute 'reset role';
end $test$;
rollback;
select 'PASS: full checkout receipt, distinct duplicate/missing, immutable operators, tenant and role isolation' as result;
