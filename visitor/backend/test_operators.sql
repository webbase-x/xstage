-- Rollback-only, no real visitor or message.
begin;
do $test$
declare a uuid;b uuid;c uuid;org uuid;vid uuid:=gen_random_uuid();inv jsonb;z jsonb;pass text;
begin
 select id into a from auth.users order by id limit 1;
 select id into b from auth.users order by id offset 1 limit 1;
 select id into c from auth.users order by id offset 2 limit 1;
 if c is null then raise exception 'Need 3 test identities';end if;
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 org:=(public.visitor_action('create_org',null,'{"name":"Synthetic Operator Tenant","display_name":"Issuer A"}')->>'id')::uuid;
 inv:=public.visitor_action('create_invite',org,'{"role":"guard"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 perform public.visitor_action('join',null,jsonb_build_object('token',inv->>'token','display_name','Exit Guard B'));
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 inv:=public.visitor_action('create_invite',org,'{"role":"member"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 perform public.visitor_action('join',null,jsonb_build_object('token',inv->>'token','display_name','Member C'));
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 z:=public.visitor_action('checkin',org,jsonb_build_object('request_id',vid,'recipient_id',c,'visitor_name','Synthetic Visitor','purpose','Test','created_by',b,'created_by_name','Fake'));
 pass:=z->>'pass_no';
 perform public.visitor_action('profile',org,'{"display_name":"Renamed A"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 z:=public.visitor_action('checkout',org,jsonb_build_object('pass_no',pass,'checked_out_by',a,'checked_out_by_name','Fake'));
 if z->>'ok'<>'true' then raise exception 'Checkout failed';end if;
 perform public.visitor_action('profile',org,'{"display_name":"Renamed B"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 z:=public.visitor_action('checkout',org,jsonb_build_object('pass_no',pass));
 if z->>'ok'<>'false' then raise exception 'Duplicate checkout';end if;
 z:=public.visitor_action('dashboard',org,'{}')->'visits'->0;
 if z->>'issued_by'<>a::text or z->>'issued_by_name'<>'Issuer A' or z->>'checked_out_by'<>b::text or z->>'checked_out_by_name'<>'Exit Guard B' then raise exception 'Actor snapshots or idempotency failed: %',z;end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 z:=public.visitor_action('dashboard',org,'{}')->'visits'->0;
 if z->>'issued_by' is not null or z->>'checked_out_by' is not null or z->>'issued_by_name' is not null then raise exception 'Operator identity exposed to member';end if;
 execute 'reset role';
end $test$;
rollback;
select 'PASS: check-in and checkout actor snapshots, spoof prevention, duplicate scan safety, member privacy' as result;
