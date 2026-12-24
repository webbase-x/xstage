-- Synthetic tenant regression, always rolled back; uses existing auth UUIDs internally without exposing them.
begin;
do $test$
declare
 a uuid; b uuid; c uuid; x uuid; y uuid; inv jsonb; joined jsonb; result jsonb; v_id uuid:=gen_random_uuid(); pass text; blocked boolean;
begin
 select id into a from auth.users order by id limit 1;
 select id into b from auth.users order by id offset 1 limit 1;
 select id into c from auth.users order by id offset 2 limit 1;
 if a is null or b is null or c is null then raise exception 'Need 3 auth test identities'; end if;
 if has_function_privilege('anon','public.visitor_action(text,uuid,jsonb)','EXECUTE') or has_function_privilege('authenticated','public.visitor_service_action(text,uuid,jsonb)','EXECUTE') or has_table_privilege('authenticated','visitor_private.visits','SELECT') then raise exception 'unsafe grants'; end if;
 execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','app_metadata',jsonb_build_object('provider','google','providers',jsonb_build_array('google')))::text,true);
 x:=(public.visitor_action('create_org',null,'{"name":"Synthetic Tenant A","kind":"OTHER","display_name":"Owner A"}')->>'id')::uuid;
 inv:=public.visitor_action('create_invite',x,'{"role":"member","max_uses":2,"days":1}');
 if inv->>'token' is null then raise exception 'invite missing';end if;
 result:=public.visitor_action('org_update',x,'{"name":"Synthetic Tenant AA","notify_mode":"WEB"}');
 if result->>'ok'<>'true' then raise exception 'org update failed';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated','app_metadata',jsonb_build_object('provider','google','providers',jsonb_build_array('google')))::text,true);
 y:=(public.visitor_action('create_org',null,'{"name":"Synthetic Tenant B","kind":"OTHER","display_name":"Owner B"}')->>'id')::uuid;
 blocked:=false;begin perform public.visitor_action('dashboard',x,'{}');exception when insufficient_privilege then blocked:=true;end;
 if not blocked then raise exception 'tenant isolation failed';end if;
 joined:=public.visitor_action('join',null,jsonb_build_object('token',inv->>'token','display_name','Member B'));
 if joined->>'role'<>'member' or joined->>'id'<>x::text then raise exception 'join failed';end if;
 result:=public.visitor_action('join',null,jsonb_build_object('token',inv->>'token','display_name','Member B'));
 if result->>'existing'<>'true' then raise exception 'repeat join failed';end if;
 blocked:=false;begin perform public.visitor_action('create_invite',x,'{"role":"guard"}');exception when insufficient_privilege then blocked:=true;end;
 if not blocked then raise exception 'member escalated privilege';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','app_metadata',jsonb_build_object('provider','google','providers',jsonb_build_array('google')))::text,true);
 blocked:=false;begin perform public.visitor_action('checkin',x,jsonb_build_object('request_id',gen_random_uuid(),'recipient_id',c,'visitor_name','Synthetic','purpose','test'));exception when others then if sqlerrm='recipient_not_found' then blocked:=true;else raise;end if;end;
 if not blocked then raise exception 'cross recipient not blocked';end if;
 result:=public.visitor_action('checkin',x,jsonb_build_object('request_id',v_id,'recipient_id',b,'visitor_name','Synthetic Visitor','purpose','Regression','source','MANUAL'));
 pass:=result->>'pass_no';if pass is null then raise exception 'checkin failed';end if;
 result:=public.visitor_action('checkin',x,jsonb_build_object('request_id',v_id,'recipient_id',b,'visitor_name','Synthetic Visitor','purpose','Regression','source','MANUAL'));
 if result->>'existing'<>'true' then raise exception 'duplicate checkin';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated','app_metadata',jsonb_build_object('provider','google'))::text,true);
 result:=public.visitor_action('dashboard',x,'{}');if jsonb_array_length(result->'visits')<>1 then raise exception 'recipient visibility wrong';end if;
 result:=public.visitor_action('dashboard',y,'{}');if jsonb_array_length(result->'visits')<>0 then raise exception 'cross org visibility wrong';end if;
 result:=public.visitor_action('acknowledge',x,jsonb_build_object('id',v_id));if result->>'ok'<>'true' then raise exception 'ack failed';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'role','authenticated','app_metadata',jsonb_build_object('provider','email'))::text,true);
 blocked:=false;begin perform public.visitor_action('bootstrap',null,'{}');exception when insufficient_privilege then blocked:=true;end;
 if not blocked then raise exception 'non-Google login allowed';end if;
 execute 'reset role'; execute 'set local role service_role';
 result:=public.visitor_service_action('notify_claim',x,jsonb_build_object('user_id',a,'visit_id',v_id));if result->>'id'<>v_id::text then raise exception 'notification claim failed';end if;
 result:=public.visitor_service_action('notify_claim',x,jsonb_build_object('user_id',a,'visit_id',v_id));if result is not null then raise exception 'duplicate notification not blocked';end if;
 result:=public.visitor_service_action('notify_finish',x,jsonb_build_object('visit_id',v_id,'web_status','NO_SUBSCRIPTION','line_status','DISABLED'));if result->>'ok'<>'true' then raise exception 'status failed';end if;
 execute 'reset role';execute 'set local role authenticated';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','app_metadata',jsonb_build_object('provider','google'))::text,true);
 result:=public.visitor_action('checkout',x,jsonb_build_object('pass_no',pass));if result->>'ok'<>'true' then raise exception 'checkout failed';end if;
 result:=public.visitor_action('revoke_invite',x,jsonb_build_object('id',inv->>'id'));if result->>'ok'<>'true' then raise exception 'invite revoke failed';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'role','authenticated','app_metadata',jsonb_build_object('provider','google'))::text,true);
 blocked:=false;begin perform public.visitor_action('join',null,jsonb_build_object('token',inv->>'token','display_name','Synthetic'));exception when others then if sqlerrm='invalid_invite' then blocked:=true;else raise;end if;end;
 if not blocked then raise exception 'revoked invite accepted';end if;
 execute 'reset role';
end $test$;
rollback;
select 'PASS: tenant isolation, Google-only access, role checks, invites, idempotency, notifications, checkout' as result,
       (select count(*) from visitor_private.organizations) as persisted_org_count;
