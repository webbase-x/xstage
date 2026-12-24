-- VISITOR v1.7.0: per-organization service flow. Apply after visitor_v161_checkout.sql.
-- Defaults keep the previous behaviour (auto print, recipient required).
begin;
alter table visitor_private.organizations
 add column if not exists auto_print boolean not null default true,
 add column if not exists require_recipient boolean not null default true;
create or replace function visitor_private.action(p_action text,p_org uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); claims jsonb:=auth.jwt(); r text; o visitor_private.organizations%rowtype;
 inv visitor_private.invites%rowtype; m visitor_private.memberships%rowtype; v visitor_private.visits%rowtype;
 token text; v_name text; v_kind text; v_mode text; target uuid; request_id uuid; code text; role_value text;
 max_uses_value int; days_value int; active_value boolean; current_role text; result jsonb; member_rows jsonb; visit_rows jsonb;
 dep_id uuid; contact_id uuid; dep visitor_private.departments%rowtype; contact visitor_private.contacts%rowtype;
 recipient_value text; selected_departments jsonb;
 endpoint_value text; p256_value text; auth_value text; pass_value text; purpose_value text; plate_value text; source_value text;
begin
 if u is null or coalesce((claims->>'is_anonymous')::boolean,false) or not (
 coalesce(claims->'app_metadata'->>'provider','')='google' or
 coalesce(claims->'app_metadata'->'providers','[]'::jsonb) ? 'google'
 ) then raise exception 'google_required' using errcode='42501'; end if;
 p_data:=coalesce(p_data,'{}'::jsonb);
 if p_action='bootstrap' then
   select coalesce(jsonb_agg(jsonb_build_object('id',o1.id,'name',o1.name,'kind',o1.kind,'role',m1.role,'display_name',m1.display_name) order by o1.name),'[]'::jsonb)
     into result from visitor_private.memberships m1 join visitor_private.organizations o1 on o1.id=m1.org_id where m1.user_id=u and m1.active;
   return jsonb_build_object('organizations',result);
 elsif p_action='create_org' then
   v_name:=visitor_private.safe_text(p_data->>'name',120); v_kind:=coalesce(p_data->>'kind','OTHER');
   if char_length(v_name)<2 or v_kind not in ('SCHOOL','GOVERNMENT','COMPANY','HOSPITAL','OTHER') then raise exception 'invalid_org'; end if;
   if (select count(*) from visitor_private.memberships where user_id=u and role='owner' and active)>=10 then raise exception 'org_limit'; end if;
   insert into visitor_private.organizations(name,kind,created_by) values(v_name,v_kind,u) returning * into o;
   insert into visitor_private.memberships(org_id,user_id,display_name,role) values(o.id,u,coalesce(nullif(visitor_private.safe_text(p_data->>'display_name',120),''),'ผู้ดูแล'),'owner');
   perform visitor_private.log_event(o.id,u,'create_org');
   return jsonb_build_object('id',o.id,'name',o.name);
 elsif p_action='join' then
   token:=p_data->>'token'; if token is null or token !~ '^[a-f0-9]{64}$' then raise exception 'invalid_invite'; end if;
   select * into inv from visitor_private.invites where token_hash=visitor_private.hash_token(token) for update;
   if not found or inv.revoked or inv.expires_at<=now() then raise exception 'invalid_invite'; end if;
   select * into m from visitor_private.memberships where org_id=inv.org_id and user_id=u;
   if found then
     if not m.active then raise exception 'membership_disabled'; end if;
     return jsonb_build_object('id',inv.org_id,'role',m.role,'existing',true);
   end if;
   if inv.max_uses is not null and inv.uses>=inv.max_uses then raise exception 'invite_full'; end if;
   insert into visitor_private.memberships(org_id,user_id,display_name,role) values(inv.org_id,u,coalesce(nullif(visitor_private.safe_text(p_data->>'display_name',120),''),'สมาชิก'),inv.role);
   update visitor_private.invites set uses=uses+1 where id=inv.id;
   perform visitor_private.log_event(inv.org_id,u,'join');
   return jsonb_build_object('id',inv.org_id,'role',inv.role,'existing',false);
 elsif p_action='push_disable_device' then
   update visitor_private.push_subscriptions set active=false where user_id=u and endpoint=p_data->>'endpoint';
   return jsonb_build_object('ok',true);
 end if;
 r:=visitor_private.role_for(p_org,u);
 if r is null then raise exception 'not_a_member' using errcode='42501'; end if;
 select * into o from visitor_private.organizations where id=p_org;
 if p_action='dashboard' then
   select coalesce(jsonb_agg(jsonb_build_object('user_id',m1.user_id,'display_name',m1.display_name,'role',m1.role,'active',m1.active) order by m1.display_name),'[]'::jsonb)
   into member_rows from visitor_private.memberships m1 where m1.org_id=p_org and ((r in ('owner','admin')) or (r='guard' and m1.active) or m1.user_id=u);
   select coalesce(jsonb_agg(to_jsonb(q) order by q.checked_in_at desc),'[]'::jsonb) into visit_rows from (
      select id,pass_no,recipient_id,recipient_name,department_id,department_name,(recipient_id=u or visitor_private.followed_visit(p_org,id,department_id,u)) as can_acknowledge,
       case when r in ('owner','admin','guard') then created_by end as issued_by,
       case when r in ('owner','admin','guard') then coalesce(created_by_name,(select m1.display_name from visitor_private.memberships m1 where m1.org_id=p_org and m1.user_id=visits.created_by)) end as issued_by_name,
       case when r in ('owner','admin','guard') then created_by_name is null end as issued_by_legacy,
       case when r in ('owner','admin','guard') then checked_out_by end as checked_out_by,
       case when r in ('owner','admin','guard') then checked_out_by_name end as checked_out_by_name,
       visitor_name,purpose,vehicle_plate,source,checked_in_at,checked_out_at,acknowledged_at,web_status,line_status
      from visitor_private.visits where org_id=p_org and (r in ('owner','admin','guard') or recipient_id=u or visitor_private.followed_visit(p_org,id,department_id,u)) order by checked_in_at desc limit 200
   )q;
   return jsonb_build_object('org',jsonb_build_object('id',o.id,'name',o.name,'kind',o.kind,'notify_mode',o.notify_mode,'auto_print',o.auto_print,'require_recipient',o.require_recipient),
    'role',r,'members',member_rows,'visits',visit_rows,
    'departments',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'name',d.name,'active',d.active) order by d.name) from visitor_private.departments d where d.org_id=p_org and (d.active or r in ('owner','admin'))),'[]'::jsonb),
    'contacts',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'department_id',c.department_id,'name',c.name,'user_id',c.user_id,'active',c.active) order by c.name) from visitor_private.contacts c join visitor_private.departments d on d.org_id=c.org_id and d.id=c.department_id where c.org_id=p_org and (r in ('owner','admin') or (r='guard' and c.active and d.active))),'[]'::jsonb),
    'followed_departments',coalesce((select jsonb_agg(f.department_id) from visitor_private.department_follows f join visitor_private.departments d on d.org_id=f.org_id and d.id=f.department_id and d.active where f.org_id=p_org and f.user_id=u),'[]'::jsonb),
    'stats',jsonb_build_object('active',(select count(*) from visitor_private.visits where org_id=p_org and checked_out_at is null and (r in ('owner','admin','guard') or recipient_id=u or visitor_private.followed_visit(p_org,id,department_id,u))),
     'today',(select count(*) from visitor_private.visits where org_id=p_org and checked_in_at>=date_trunc('day',now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok' and (r in ('owner','admin','guard') or recipient_id=u or visitor_private.followed_visit(p_org,id,department_id,u)))),
    'line',coalesce((select jsonb_build_object('configured',true,'basic_id',basic_id,'bot_name',bot_name) from visitor_private.line_config where org_id=p_org),jsonb_build_object('configured',false)),
    'line_linked',exists(select 1 from visitor_private.line_links where org_id=p_org and user_id=u),
    'push_devices',(select count(*) from visitor_private.push_subscriptions where org_id=p_org and user_id=u and active));
 elsif p_action='profile' then
  v_name:=visitor_private.safe_text(p_data->>'display_name',120); if v_name='' then raise exception 'invalid_name'; end if;
  update visitor_private.memberships set display_name=v_name where org_id=p_org and user_id=u;
  return jsonb_build_object('ok',true);
 elsif p_action='invites' then
  if r not in ('owner','admin') then raise exception 'forbidden' using errcode='42501'; end if;
  select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]'::jsonb) into result from (select id,role,max_uses,uses,expires_at,revoked,created_at from visitor_private.invites where org_id=p_org order by created_at desc limit 50)q;
  return result;
 elsif p_action='create_invite' then
  if r not in ('owner','admin') then raise exception 'forbidden' using errcode='42501'; end if;
  role_value:=coalesce(p_data->>'role','member'); if role_value not in ('member','guard') then raise exception 'invalid_role'; end if;
  max_uses_value:=null;
  days_value:=greatest(1,least(30,coalesce((p_data->>'days')::int,7)));
  if (select count(*) from visitor_private.invites where org_id=p_org and not revoked and expires_at>now() and (max_uses is null or uses<max_uses))>=20 then raise exception 'invite_limit'; end if;
  token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  insert into visitor_private.invites(org_id,token_hash,role,created_by,max_uses,expires_at) values(p_org,visitor_private.hash_token(token),role_value,u,max_uses_value,now()+make_interval(days=>days_value)) returning * into inv;
  perform visitor_private.log_event(p_org,u,'create_invite');
  return jsonb_build_object('id',inv.id,'token',token,'expires_at',inv.expires_at,'role',inv.role,'max_uses',inv.max_uses);
 elsif p_action='revoke_invite' then
  if r not in ('owner','admin') then raise exception 'forbidden' using errcode='42501'; end if;
  update visitor_private.invites set revoked=true where org_id=p_org and id=(p_data->>'id')::uuid;
  return jsonb_build_object('ok',found);
 elsif p_action='member_update' then
  if r not in ('owner','admin') then raise exception 'forbidden' using errcode='42501'; end if;
  target:=(p_data->>'user_id')::uuid; role_value:=p_data->>'role'; active_value:=coalesce((p_data->>'active')::boolean,true);
  select role into current_role from visitor_private.memberships where org_id=p_org and user_id=target for update;
  if not found or target=u or current_role='owner' or role_value not in ('admin','guard','member') or (r='admin' and (role_value='admin' or current_role='admin')) then raise exception 'forbidden' using errcode='42501'; end if;
  update visitor_private.memberships set role=role_value,active=active_value where org_id=p_org and user_id=target;
  if not active_value then update visitor_private.push_subscriptions set active=false where org_id=p_org and user_id=target; delete from visitor_private.line_codes where org_id=p_org and user_id=target; delete from visitor_private.line_links where org_id=p_org and user_id=target; end if;
  perform visitor_private.log_event(p_org,u,'member_update');
  return jsonb_build_object('ok',true);
 elsif p_action='department_save' then
  if r not in ('owner','admin') then raise exception 'forbidden' using errcode='42501'; end if;
  v_name:=visitor_private.safe_text(p_data->>'name',120); dep_id:=nullif(p_data->>'id','')::uuid; active_value:=coalesce((p_data->>'active')::boolean,true);
  if v_name='' or visitor_private.has_identifier(v_name) then raise exception 'invalid_department'; end if;
  if dep_id is null then
    insert into visitor_private.departments(org_id,name,active) values(p_org,v_name,active_value) returning id into dep_id;
  else
    update visitor_private.departments set name=v_name,active=active_value where org_id=p_org and id=dep_id;
    if not found then raise exception 'invalid_department'; end if;
  end if;
  perform visitor_private.log_event(p_org,u,'department_save');
  return jsonb_build_object('id',dep_id);
 elsif p_action='contact_save' then
  if r not in ('owner','admin') then raise exception 'forbidden' using errcode='42501'; end if;
  v_name:=visitor_private.safe_text(p_data->>'name',120); dep_id:=nullif(p_data->>'department_id','')::uuid; contact_id:=nullif(p_data->>'id','')::uuid;
  target:=nullif(p_data->>'user_id','')::uuid; active_value:=coalesce((p_data->>'active')::boolean,true);
  if v_name='' or visitor_private.has_identifier(v_name) or not exists(select 1 from visitor_private.departments where org_id=p_org and id=dep_id) then raise exception 'invalid_contact'; end if;
  if target is not null and visitor_private.role_for(p_org,target) is null then raise exception 'recipient_not_found'; end if;
  if contact_id is null then
    insert into visitor_private.contacts(org_id,department_id,name,user_id,active) values(p_org,dep_id,v_name,target,active_value) returning id into contact_id;
  else
    update visitor_private.contacts set name=v_name,department_id=dep_id,user_id=target,active=active_value where org_id=p_org and id=contact_id;
    if not found then raise exception 'invalid_contact'; end if;
  end if;
  perform visitor_private.log_event(p_org,u,'contact_save');
  return jsonb_build_object('id',contact_id);
 elsif p_action='follow_departments' then
  selected_departments:=p_data->'department_ids';
  if selected_departments is null or jsonb_typeof(selected_departments)<>'array' then raise exception 'invalid_department'; end if;
  if exists(select 1 from jsonb_array_elements_text(selected_departments) x(id) where not exists(select 1 from visitor_private.departments d where d.org_id=p_org and d.id=x.id::uuid and d.active)) then raise exception 'invalid_department'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text||u::text,2));
  delete from visitor_private.department_follows where org_id=p_org and user_id=u and department_id not in (select x.id::uuid from jsonb_array_elements_text(selected_departments) x(id));
  insert into visitor_private.department_follows(org_id,department_id,user_id) select p_org,x.id::uuid,u from jsonb_array_elements_text(selected_departments) x(id) on conflict do nothing;
  return jsonb_build_object('ok',true);
 elsif p_action='service_update' then
  if r not in ('owner','admin') then raise exception 'forbidden' using errcode='42501'; end if;
  if coalesce(p_data->>'auto_print','') not in ('true','false') or coalesce(p_data->>'require_recipient','') not in ('true','false') then raise exception 'invalid_org'; end if;
  update visitor_private.organizations set auto_print=(p_data->>'auto_print')::boolean,require_recipient=(p_data->>'require_recipient')::boolean,updated_at=now() where id=p_org;
  perform visitor_private.log_event(p_org,u,'service_update');
  return jsonb_build_object('ok',true);
 elsif p_action='org_update' then
  if r not in ('owner','admin') then raise exception 'forbidden' using errcode='42501'; end if;
  v_name:=visitor_private.safe_text(p_data->>'name',120); v_mode:=p_data->>'notify_mode';
  if char_length(v_name)<2 or v_mode not in ('BOTH','WEB','LINE','FALLBACK') then raise exception 'invalid_org'; end if;
  update visitor_private.organizations set name=v_name,notify_mode=v_mode,updated_at=now() where id=p_org;
  return jsonb_build_object('ok',true);
 elsif p_action='checkin' then
  if r not in ('owner','admin','guard') then raise exception 'forbidden' using errcode='42501'; end if;
  target:=nullif(p_data->>'recipient_id','')::uuid; dep_id:=nullif(p_data->>'department_id','')::uuid; contact_id:=nullif(p_data->>'contact_id','')::uuid; request_id:=(p_data->>'request_id')::uuid;
  if request_id is null then raise exception 'invalid_request'; end if;
  select * into v from visitor_private.visits where id=request_id and org_id=p_org and created_by=u;
  if found then return jsonb_build_object('id',v.id,'pass_no',v.pass_no,'existing',true); end if;
  if dep_id is not null then
    select * into dep from visitor_private.departments where org_id=p_org and id=dep_id and active;
    if not found then raise exception 'invalid_department'; end if;
  end if;
  if contact_id is not null then
    if target is not null or dep_id is null then raise exception 'invalid_contact'; end if;
    select * into contact from visitor_private.contacts where org_id=p_org and id=contact_id and department_id=dep_id and active;
    if not found then raise exception 'invalid_contact'; end if;
    recipient_value:=contact.name;
    if visitor_private.role_for(p_org,contact.user_id) is not null then target:=contact.user_id; end if;
  elsif target is not null then
    select * into m from visitor_private.memberships where org_id=p_org and user_id=target and active;
    if not found then raise exception 'recipient_not_found'; end if;
    recipient_value:=m.display_name;
  elsif dep_id is not null then recipient_value:=dep.name;
  elsif not o.require_recipient then recipient_value:='ไม่ระบุ';
  else raise exception 'recipient_not_found';
  end if;
  v_name:=visitor_private.safe_text(p_data->>'visitor_name',120); purpose_value:=visitor_private.safe_text(p_data->>'purpose',200); plate_value:=nullif(visitor_private.safe_text(p_data->>'vehicle_plate',40),''); source_value:=coalesce(p_data->>'source','MANUAL');
  if v_name='' or purpose_value='' or source_value not in ('MANUAL','OCR','SMARTCARD') or visitor_private.has_identifier(v_name) or visitor_private.has_identifier(purpose_value) or visitor_private.has_identifier(plate_value) then raise exception 'invalid_visitor_text'; end if;
  -- Scanned entries: the same person scanned again shortly after is one visit.
  if coalesce(p_data->>'auto','')='true' then
    perform pg_advisory_xact_lock(hashtextextended(p_org::text||v_name,3));
    select * into v from visitor_private.visits x where x.org_id=p_org and x.visitor_name=v_name and x.recipient_name=recipient_value and x.department_id is not distinct from dep_id and x.checked_out_at is null and x.checked_in_at>clock_timestamp()-interval '2 minutes' order by x.checked_in_at desc limit 1;
    if found then return jsonb_build_object('id',v.id,'pass_no',v.pass_no,'existing',true,'duplicate',true); end if;
  end if;
  if (select count(*) from visitor_private.visits where org_id=p_org and created_by=u and checked_in_at>now()-interval '1 minute')>=20 then raise exception 'rate_limited'; end if;
  pass_value:=upper(left(replace(request_id::text,'-',''),10));
  insert into visitor_private.visits(id,org_id,created_by,created_by_name,recipient_id,recipient_name,department_id,department_name,visitor_name,purpose,vehicle_plate,source,pass_no) values(request_id,p_org,u,(select display_name from visitor_private.memberships where org_id=p_org and user_id=u),target,recipient_value,dep_id,dep.name,v_name,purpose_value,plate_value,source_value,pass_value) on conflict (id) do nothing returning * into v;
  if not found then
    select * into v from visitor_private.visits where id=request_id and org_id=p_org and created_by=u; if not found then raise exception 'invalid_request'; end if;
  elsif target is null and dep_id is null then
    update visitor_private.visits set web_status='DISABLED',line_status='DISABLED' where org_id=p_org and id=v.id;
  elsif dep_id is not null then
    insert into visitor_private.visit_followers(org_id,visit_id,user_id)
      select p_org,v.id,f.user_id from visitor_private.department_follows f join visitor_private.memberships mm on mm.org_id=f.org_id and mm.user_id=f.user_id and mm.active
      where f.org_id=p_org and f.department_id=dep_id on conflict do nothing;
  end if;
  return jsonb_build_object('id',v.id,'pass_no',v.pass_no);
 elsif p_action='checkout' then
  if r not in ('owner','admin','guard') then raise exception 'forbidden' using errcode='42501'; end if;
  pass_value:=upper(btrim(coalesce(p_data->>'pass_no','')));
  if pass_value !~ '^[A-F0-9]{10}$' then raise exception 'invalid_pass'; end if;
  update visitor_private.visits set checked_out_at=now(),checked_out_by=u,checked_out_by_name=(select display_name from visitor_private.memberships where org_id=p_org and user_id=u) where org_id=p_org and pass_no=pass_value and checked_out_at is null returning * into v;
  if found then
    v_mode:='CHECKED_OUT';
  else
    select * into v from visitor_private.visits where org_id=p_org and pass_no=pass_value;
    if not found then return jsonb_build_object('ok',false,'status','NOT_FOUND','visit',null); end if;
    v_mode:='ALREADY_CHECKED_OUT';
  end if;
  -- Return only the selected tenant's pass to authorized staff, even if it is
  -- older than the dashboard's newest 200 rows. A duplicate never updates it.
  return jsonb_build_object('ok',v_mode='CHECKED_OUT','status',v_mode,'visitor_name',v.visitor_name,
    'visit',jsonb_build_object('pass_no',v.pass_no,'visitor_name',v.visitor_name,
    'recipient_name',v.recipient_name,'department_name',v.department_name,
    'checked_in_at',v.checked_in_at,'checked_out_at',v.checked_out_at,
    'issued_by_name',coalesce(v.created_by_name,(select display_name from visitor_private.memberships where org_id=p_org and user_id=v.created_by)),
    'issued_by_legacy',v.created_by_name is null,
    'checked_out_by_name',v.checked_out_by_name));
 elsif p_action='acknowledge' then
  update visitor_private.visits set acknowledged_at=now(),acknowledged_by=u where org_id=p_org and id=(p_data->>'id')::uuid and (recipient_id=u or visitor_private.followed_visit(p_org,id,department_id,u)) and checked_out_at is null and acknowledged_at is null;
  return jsonb_build_object('ok',found);
 elsif p_action='push_enable' then
  endpoint_value:=p_data->>'endpoint';p256_value:=p_data->>'p256dh';auth_value:=p_data->>'auth';
  if endpoint_value is null or length(endpoint_value)>2048 or endpoint_value !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/' or p256_value is null or p256_value !~ '^[A-Za-z0-9_-]{80,120}={0,2}$' or auth_value is null or auth_value !~ '^[A-Za-z0-9_-]{16,40}={0,2}$' then raise exception 'invalid_subscription'; end if;
  -- An endpoint may belong to several organizations for the same account, never two accounts.
  perform pg_advisory_xact_lock(hashtextextended(endpoint_value,0));
  if exists(select 1 from visitor_private.push_subscriptions where endpoint=endpoint_value and user_id<>u and active) then raise exception 'device_in_use'; end if;
  if (select count(*) from visitor_private.push_subscriptions where org_id=p_org and user_id=u and active)>=10 and not exists(select 1 from visitor_private.push_subscriptions where org_id=p_org and user_id=u and endpoint=endpoint_value) then raise exception 'device_limit'; end if;
  insert into visitor_private.push_subscriptions(org_id,user_id,endpoint,p256dh,auth_key) values(p_org,u,endpoint_value,p256_value,auth_value) on conflict(org_id,user_id,endpoint) do update set active=true,p256dh=excluded.p256dh,auth_key=excluded.auth_key;
  return jsonb_build_object('ok',true);
 elsif p_action='push_disable' then
  update visitor_private.push_subscriptions set active=false where org_id=p_org and user_id=u and endpoint=p_data->>'endpoint';
  return jsonb_build_object('ok',true);
 elsif p_action='line_code' then
  if not exists(select 1 from visitor_private.line_config where org_id=p_org) then raise exception 'line_not_configured'; end if;
  code:=upper(left(replace(gen_random_uuid()::text,'-',''),12));
  insert into visitor_private.line_codes(org_id,user_id,code_hash,expires_at) values(p_org,u,visitor_private.hash_token(code),now()+interval '15 minutes')
  on conflict(org_id,user_id) do update set code_hash=excluded.code_hash,expires_at=excluded.expires_at;
  return jsonb_build_object('code',code,'expires_at',now()+interval '15 minutes');
 elsif p_action='line_unlink' then
  delete from visitor_private.line_codes where org_id=p_org and user_id=u;
  delete from visitor_private.line_links where org_id=p_org and user_id=u;
  return jsonb_build_object('ok',true);
 end if;
 raise exception 'unknown_action';
end $$;commit;
