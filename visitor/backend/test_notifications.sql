-- Rollback-only tests: no real LINE or push traffic.
begin;
do $test$
declare a uuid; b uuid; x uuid; y uuid; r jsonb; code text; endpoint text:='https://fcm.googleapis.com/fcm/send/synthetic-visitor-test'; blocked boolean;
begin
 select id into a from auth.users order by id limit 1;
 select id into b from auth.users order by id offset 1 limit 1;
 if a is null or b is null then raise exception 'Need two test identities'; end if;
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','app_metadata',jsonb_build_object('provider','google'))::text,true);
 x:=(public.visitor_action('create_org',null,'{"name":"Synthetic Notify A","kind":"OTHER","display_name":"Admin A"}')->>'id')::uuid;
 r:=public.visitor_action('push_enable',x,jsonb_build_object('endpoint',endpoint,'p256dh',repeat('A',87),'auth',repeat('A',22)));
 if r->>'ok'<>'true' then raise exception 'push registration';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated','app_metadata',jsonb_build_object('provider','google'))::text,true);
 y:=(public.visitor_action('create_org',null,'{"name":"Synthetic Notify B","kind":"OTHER","display_name":"Admin B"}')->>'id')::uuid;
 blocked:=false;begin perform public.visitor_action('push_enable',y,jsonb_build_object('endpoint',endpoint,'p256dh',repeat('A',87),'auth',repeat('A',22)));exception when others then if sqlerrm='device_in_use' then blocked:=true;else raise;end if;end;
 if not blocked then raise exception 'push device reused by other account';end if;
 execute 'reset role'; execute 'set local role service_role';
 r:=public.visitor_service_action('test_push',x,jsonb_build_object('user_id',a));
 if jsonb_array_length(r->'devices')<>1 then raise exception 'push target missing';end if;
 r:=public.visitor_service_action('test_push',y,jsonb_build_object('user_id',b));
 if jsonb_array_length(r->'devices')<>0 then raise exception 'push cross tenant';end if;
 r:=public.visitor_service_action('line_save',x,jsonb_build_object('user_id',a,'token',repeat('a',50),'secret',repeat('b',32),'bot_user_id','U'||repeat('1',32),'basic_id','@synthetic','bot_name','Synthetic'));
 if r->>'ok'<>'true' then raise exception 'vault save';end if;
 r:=public.visitor_service_action('line_get',x,'{}');
 if r->>'token'<>repeat('a',50) then raise exception 'vault read';end if;
 if public.visitor_service_action('line_get',y,'{}') is not null then raise exception 'cross tenant LINE leakage';end if;
 blocked:=false;begin perform public.visitor_service_action('line_save',y,jsonb_build_object('user_id',b,'token',repeat('a',50),'secret',repeat('b',32),'bot_user_id','U'||repeat('1',32),'basic_id','@synthetic','bot_name','Synthetic'));exception when others then if sqlerrm='line_already_used' then blocked:=true;else raise;end if;end;
 if not blocked then raise exception 'duplicate LINE OA';end if;
 execute 'reset role';execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','app_metadata',jsonb_build_object('provider','google'))::text,true);
 r:=public.visitor_action('line_code',x,'{}');code:=r->>'code';
 if code !~ '^[A-F0-9]{12}$' then raise exception 'LINE code invalid';end if;
 r:=public.visitor_action('dashboard',x,'{}');
 if r->'line' ? 'token' or r->'line' ? 'secret' then raise exception 'LINE secret exposed';end if;
 execute 'reset role';execute 'set local role service_role';
 r:=public.visitor_service_action('line_bind',y,jsonb_build_object('code',code,'line_user_id','U'||repeat('2',32)));
 if r->>'ok'<>'false' then raise exception 'cross tenant LINK';end if;
 r:=public.visitor_service_action('line_bind',x,jsonb_build_object('code',code,'line_user_id','U'||repeat('2',32)));
 if r->>'ok'<>'true' then raise exception 'line bind failed';end if;
 r:=public.visitor_service_action('line_bind',x,jsonb_build_object('code',code,'line_user_id','U'||repeat('3',32)));
 if r->>'ok'<>'false' then raise exception 'line code reused';end if;
 execute 'reset role';
end $test$;
rollback;
select 'PASS: Push endpoint ownership, tenant-scoped targeting, encrypted LINE secrets, tenant-locked one-time linking' as result,
 (select count(*) from visitor_private.organizations) as persisted_org_count;
