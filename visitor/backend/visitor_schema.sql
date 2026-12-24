-- X-Stage VISITOR 1.0: isolated private tenant data. No existing WCS tables are altered.
begin;
create schema visitor_private;
revoke all on schema visitor_private from public, anon, authenticated;
grant usage on schema visitor_private to authenticated, service_role;

create table visitor_private.organizations (
 id uuid primary key default gen_random_uuid(), name text not null check(char_length(name) between 2 and 120),
 kind text not null default 'OTHER' check(kind in ('SCHOOL','GOVERNMENT','COMPANY','HOSPITAL','OTHER')),
 created_by uuid not null, notify_mode text not null default 'BOTH' check(notify_mode in ('BOTH','WEB','LINE','FALLBACK')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table visitor_private.memberships (
 org_id uuid references visitor_private.organizations(id) on delete cascade, user_id uuid references auth.users(id) on delete cascade,
 display_name text not null check(char_length(display_name) between 1 and 120),
 role text not null check(role in ('owner','admin','guard','member')), active boolean not null default true,
 joined_at timestamptz not null default now(), primary key(org_id,user_id)
);
create index visitor_members_user on visitor_private.memberships(user_id,org_id) where active;
create table visitor_private.invites (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references visitor_private.organizations(id) on delete cascade,
 token_hash text not null unique, role text not null check(role in ('member','guard')), created_by uuid not null,
 max_uses int not null check(max_uses between 1 and 100), uses int not null default 0 check(uses>=0),
 expires_at timestamptz not null, revoked boolean not null default false, created_at timestamptz not null default now()
);
create index visitor_invites_org on visitor_private.invites(org_id,created_at desc);
create table visitor_private.visits (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references visitor_private.organizations(id) on delete cascade,
 created_by uuid not null, recipient_id uuid, recipient_name text not null,
 visitor_name text not null check(char_length(visitor_name) between 1 and 120),
 purpose text not null check(char_length(purpose) between 1 and 200),
 vehicle_plate text check(vehicle_plate is null or char_length(vehicle_plate)<=40),
 source text not null check(source in ('MANUAL','OCR','SMARTCARD')), pass_no text not null,
 checked_in_at timestamptz not null default now(), checked_out_at timestamptz, acknowledged_at timestamptz,
 web_status text not null default 'PENDING', line_status text not null default 'PENDING', last_notify_at timestamptz,
 unique(org_id,pass_no), foreign key(org_id,recipient_id) references visitor_private.memberships(org_id,user_id) on delete set null (recipient_id)
);
create index visitor_visits_org_time on visitor_private.visits(org_id,checked_in_at desc);
create index visitor_visits_recipient_time on visitor_private.visits(org_id,recipient_id,checked_in_at desc);
create index visitor_visits_active on visitor_private.visits(org_id,checked_in_at desc) where checked_out_at is null;
create index visitor_visits_notify on visitor_private.visits(org_id,last_notify_at) where last_notify_at is not null;
create table visitor_private.push_subscriptions (
 id uuid primary key default gen_random_uuid(), org_id uuid not null, user_id uuid not null,
 endpoint text not null check(char_length(endpoint)<=2048), p256dh text not null check(char_length(p256dh)<=200), auth_key text not null check(char_length(auth_key)<=80),
 active boolean not null default true, created_at timestamptz not null default now(),
 foreign key(org_id,user_id) references visitor_private.memberships(org_id,user_id) on delete cascade,
 unique(org_id,user_id,endpoint)
);
create index visitor_push_lookup on visitor_private.push_subscriptions(org_id,user_id) where active;
create index visitor_push_endpoint on visitor_private.push_subscriptions(endpoint);
create table visitor_private.line_config (
 org_id uuid primary key references visitor_private.organizations(id) on delete cascade,
 bot_user_id text not null unique, basic_id text not null, bot_name text not null,
 token_secret_id uuid not null, channel_secret_id uuid not null, updated_at timestamptz not null default now()
);
create table visitor_private.line_links (
 org_id uuid not null, user_id uuid not null, line_user_id text not null,
 linked_at timestamptz not null default now(), primary key(org_id,user_id), unique(org_id,line_user_id),
 foreign key(org_id,user_id) references visitor_private.memberships(org_id,user_id) on delete cascade
);
create table visitor_private.line_codes (
 org_id uuid not null, user_id uuid not null, code_hash text not null unique, expires_at timestamptz not null,
 primary key(org_id,user_id), foreign key(org_id,user_id) references visitor_private.memberships(org_id,user_id) on delete cascade
);
create table visitor_private.audit (
 id bigint generated always as identity primary key, org_id uuid not null references visitor_private.organizations(id) on delete cascade,
 actor uuid not null, action text not null, created_at timestamptz not null default now()
);
create index visitor_audit_org_time on visitor_private.audit(org_id,created_at desc);

-- No direct data access by anon/authenticated. All tables are RLS-enabled, even in the unexposed schema.
alter table visitor_private.organizations enable row level security;
alter table visitor_private.memberships enable row level security;
alter table visitor_private.invites enable row level security;
alter table visitor_private.visits enable row level security;
alter table visitor_private.push_subscriptions enable row level security;
alter table visitor_private.line_config enable row level security;
alter table visitor_private.line_links enable row level security;
alter table visitor_private.line_codes enable row level security;
alter table visitor_private.audit enable row level security;
revoke all on all tables in schema visitor_private from public, anon, authenticated;
revoke all on all sequences in schema visitor_private from public, anon, authenticated;

create function visitor_private.hash_token(v text) returns text language sql immutable strict set search_path='' as $$select encode(sha256(convert_to(v,'UTF8')),'hex')$$;
create function visitor_private.safe_text(v text, n integer) returns text language sql immutable set search_path='' as $$
 select left(regexp_replace(btrim(coalesce(v,'')), '[[:cntrl:]]', ' ', 'g'),n)
$$;
create function visitor_private.has_identifier(v text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(v,'') ~ '([0-9๐-๙][[:space:].–—-]*){13,}'
$$;
create function visitor_private.role_for(o uuid,u uuid) returns text language sql stable security definer set search_path='' as $$
 select role from visitor_private.memberships where org_id=o and user_id=u and active
$$;
create function visitor_private.log_event(o uuid,u uuid,a text) returns void language sql security definer set search_path='' as $$
 insert into visitor_private.audit(org_id,actor,action) values(o,u,a)
$$;

create function visitor_private.action(p_action text,p_org uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); claims jsonb:=auth.jwt(); r text; o visitor_private.organizations%rowtype;
 inv visitor_private.invites%rowtype; m visitor_private.memberships%rowtype; v visitor_private.visits%rowtype;
 token text; v_name text; v_kind text; v_mode text; target uuid; request_id uuid; code text; role_value text;
 max_uses_value int; days_value int; active_value boolean; current_role text; result jsonb; member_rows jsonb; visit_rows jsonb;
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
   if inv.uses>=inv.max_uses then raise exception 'invite_full'; end if;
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
      select id,pass_no,recipient_id,recipient_name,visitor_name,purpose,vehicle_plate,source,checked_in_at,checked_out_at,acknowledged_at,web_status,line_status
      from visitor_private.visits where org_id=p_org and (r in ('owner','admin','guard') or recipient_id=u) order by checked_in_at desc limit 200
   )q;
   return jsonb_build_object('org',jsonb_build_object('id',o.id,'name',o.name,'kind',o.kind,'notify_mode',o.notify_mode),
    'role',r,'members',member_rows,'visits',visit_rows,
    'stats',jsonb_build_object('active',(select count(*) from visitor_private.visits where org_id=p_org and checked_out_at is null and (r in ('owner','admin','guard') or recipient_id=u)),
     'today',(select count(*) from visitor_private.visits where org_id=p_org and checked_in_at>=date_trunc('day',now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok' and (r in ('owner','admin','guard') or recipient_id=u))),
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
  max_uses_value:=greatest(1,least(100,coalesce((p_data->>'max_uses')::int,50)));
  days_value:=greatest(1,least(7,coalesce((p_data->>'days')::int,3)));
  if (select count(*) from visitor_private.invites where org_id=p_org and not revoked and expires_at>now() and uses<max_uses)>=20 then raise exception 'invite_limit'; end if;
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
 elsif p_action='org_update' then
  if r not in ('owner','admin') then raise exception 'forbidden' using errcode='42501'; end if;
  v_name:=visitor_private.safe_text(p_data->>'name',120); v_mode:=p_data->>'notify_mode';
  if char_length(v_name)<2 or v_mode not in ('BOTH','WEB','LINE','FALLBACK') then raise exception 'invalid_org'; end if;
  update visitor_private.organizations set name=v_name,notify_mode=v_mode,updated_at=now() where id=p_org;
  return jsonb_build_object('ok',true);
 elsif p_action='checkin' then
  if r not in ('owner','admin','guard') then raise exception 'forbidden' using errcode='42501'; end if;
  target:=(p_data->>'recipient_id')::uuid; request_id:=(p_data->>'request_id')::uuid;
  if request_id is null then raise exception 'invalid_request'; end if;
  select * into v from visitor_private.visits where id=request_id and org_id=p_org and created_by=u;
  if found then return jsonb_build_object('id',v.id,'pass_no',v.pass_no,'existing',true); end if;
  select * into m from visitor_private.memberships where org_id=p_org and user_id=target and active;
  if not found then raise exception 'recipient_not_found'; end if;
  v_name:=visitor_private.safe_text(p_data->>'visitor_name',120); purpose_value:=visitor_private.safe_text(p_data->>'purpose',200); plate_value:=nullif(visitor_private.safe_text(p_data->>'vehicle_plate',40),''); source_value:=coalesce(p_data->>'source','MANUAL');
  if v_name='' or purpose_value='' or source_value not in ('MANUAL','OCR','SMARTCARD') or visitor_private.has_identifier(v_name) or visitor_private.has_identifier(purpose_value) or visitor_private.has_identifier(plate_value) then raise exception 'invalid_visitor_text'; end if;
  if (select count(*) from visitor_private.visits where org_id=p_org and created_by=u and checked_in_at>now()-interval '1 minute')>=20 then raise exception 'rate_limited'; end if;
  pass_value:=upper(left(replace(request_id::text,'-',''),10));
  insert into visitor_private.visits(id,org_id,created_by,recipient_id,recipient_name,visitor_name,purpose,vehicle_plate,source,pass_no) values(request_id,p_org,u,target,m.display_name,v_name,purpose_value,plate_value,source_value,pass_value) on conflict (id) do nothing returning * into v;
  if not found then select * into v from visitor_private.visits where id=request_id and org_id=p_org and created_by=u; if not found then raise exception 'invalid_request'; end if; end if;
  return jsonb_build_object('id',v.id,'pass_no',v.pass_no);
 elsif p_action='checkout' then
  if r not in ('owner','admin','guard') then raise exception 'forbidden' using errcode='42501'; end if;
  pass_value:=upper(btrim(coalesce(p_data->>'pass_no','')));
  if pass_value !~ '^[A-F0-9]{10}$' then raise exception 'invalid_pass'; end if;
  update visitor_private.visits set checked_out_at=now() where org_id=p_org and pass_no=pass_value and checked_out_at is null returning * into v;
  return jsonb_build_object('ok',found,'visitor_name',v.visitor_name);
 elsif p_action='acknowledge' then
  update visitor_private.visits set acknowledged_at=coalesce(acknowledged_at,now()) where org_id=p_org and id=(p_data->>'id')::uuid and recipient_id=u and checked_out_at is null;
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
end $$;

-- The service interface is restricted to the Edge Function's service-role credential.
create function visitor_private.service_action(p_action text,p_org uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid; r text; v visitor_private.visits%rowtype; o visitor_private.organizations%rowtype; c visitor_private.line_config%rowtype;
 lc visitor_private.line_codes%rowtype; t_id uuid; s_id uuid; token text; secret text; line_uid text; result jsonb; devices jsonb;
begin
 p_data:=coalesce(p_data,'{}'::jsonb);
 if p_action='line_get' then
  select * into c from visitor_private.line_config where org_id=p_org; if not found then return null; end if;
  select decrypted_secret into token from vault.decrypted_secrets where id=c.token_secret_id;
  select decrypted_secret into secret from vault.decrypted_secrets where id=c.channel_secret_id;
  return jsonb_build_object('token',token,'secret',secret,'basic_id',c.basic_id);
 elsif p_action='line_bind' then
  line_uid:=p_data->>'line_user_id';if line_uid is null or line_uid !~ '^U[0-9a-fA-F]{32}$' or coalesce(p_data->>'code','') !~ '^[A-F0-9]{12}$' then return jsonb_build_object('ok',false); end if;
  select * into lc from visitor_private.line_codes where org_id=p_org and code_hash=visitor_private.hash_token(p_data->>'code') and expires_at>now() for update;
  if not found or visitor_private.role_for(p_org,lc.user_id) is null then return jsonb_build_object('ok',false); end if;
  if exists(select 1 from visitor_private.line_links where org_id=p_org and line_user_id=line_uid and user_id<>lc.user_id) then return jsonb_build_object('ok',false); end if;
  insert into visitor_private.line_links(org_id,user_id,line_user_id) values(p_org,lc.user_id,line_uid)
    on conflict(org_id,user_id) do update set line_user_id=excluded.line_user_id,linked_at=now();
  delete from visitor_private.line_codes where org_id=p_org and user_id=lc.user_id;
  return jsonb_build_object('ok',true);
 elsif p_action='push_dead' then
  update visitor_private.push_subscriptions set active=false where id=(p_data->>'id')::uuid and org_id=p_org;
  return jsonb_build_object('ok',true);
 elsif p_action='notify_finish' then
  update visitor_private.visits set web_status=p_data->>'web_status',line_status=p_data->>'line_status' where org_id=p_org and id=(p_data->>'visit_id')::uuid;
  return jsonb_build_object('ok',found);
 end if;
 u:=(p_data->>'user_id')::uuid; r:=visitor_private.role_for(p_org,u);
 if r is null then raise exception 'forbidden' using errcode='42501'; end if;
 if p_action='line_save' then
  if r not in ('owner','admin') then raise exception 'forbidden' using errcode='42501'; end if;
  token:=p_data->>'token'; secret:=p_data->>'secret';
  if length(coalesce(token,'')) not between 20 and 3000 or length(coalesce(secret,'')) not between 16 and 300 then raise exception 'invalid_line_config'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_org::text,1));
  if exists(select 1 from visitor_private.line_config where bot_user_id=p_data->>'bot_user_id' and org_id<>p_org) then raise exception 'line_already_used'; end if;
  select * into c from visitor_private.line_config where org_id=p_org;
  if found then
    perform vault.update_secret(c.token_secret_id,token);perform vault.update_secret(c.channel_secret_id,secret);t_id:=c.token_secret_id;s_id:=c.channel_secret_id;
    if c.bot_user_id<>p_data->>'bot_user_id' then delete from visitor_private.line_links where org_id=p_org;delete from visitor_private.line_codes where org_id=p_org; end if;
  else
    select vault.create_secret(token,'visitor-'||p_org::text||'-token','X-Stage VISITOR LINE access token') into t_id;
    select vault.create_secret(secret,'visitor-'||p_org::text||'-secret','X-Stage VISITOR LINE channel secret') into s_id;
  end if;
  insert into visitor_private.line_config(org_id,bot_user_id,basic_id,bot_name,token_secret_id,channel_secret_id) values(p_org,p_data->>'bot_user_id',p_data->>'basic_id',p_data->>'bot_name',t_id,s_id)
  on conflict(org_id) do update set bot_user_id=excluded.bot_user_id,basic_id=excluded.basic_id,bot_name=excluded.bot_name,updated_at=now();
  perform visitor_private.log_event(p_org,u,'line_config');
  return jsonb_build_object('ok',true);
 elsif p_action='test_push' then
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'endpoint',endpoint,'p256dh',p256dh,'auth',auth_key)),'[]'::jsonb) into devices from visitor_private.push_subscriptions where org_id=p_org and user_id=u and active;
  return jsonb_build_object('devices',devices);
 elsif p_action='notify_claim' then
  if r not in ('owner','admin','guard') then raise exception 'forbidden' using errcode='42501'; end if;
  if (select count(*) from visitor_private.visits where org_id=p_org and last_notify_at>now()-interval '1 minute')>=60 then raise exception 'rate_limited'; end if;
  update visitor_private.visits set last_notify_at=now() where org_id=p_org and id=(p_data->>'visit_id')::uuid and checked_out_at is null and (last_notify_at is null or last_notify_at<now()-interval '30 seconds') returning * into v;
  if not found then return null; end if;
  select * into o from visitor_private.organizations where id=p_org;
  if visitor_private.role_for(p_org,v.recipient_id) is null then return jsonb_build_object('id',v.id,'org_name',o.name,'mode',o.notify_mode,'devices','[]'::jsonb,'line_user_id',null);end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'endpoint',endpoint,'p256dh',p256dh,'auth',auth_key)),'[]'::jsonb) into devices from visitor_private.push_subscriptions where org_id=p_org and user_id=v.recipient_id and active;
  select line_user_id into line_uid from visitor_private.line_links where org_id=p_org and user_id=v.recipient_id;
  return jsonb_build_object('id',v.id,'org_name',o.name,'mode',o.notify_mode,'devices',devices,'line_user_id',line_uid);
 end if;
 raise exception 'unknown_service_action';
end $$;

-- Only invoker wrappers are exposed by PostgREST. Private roles/functions must not be reachable by anon.
create function public.visitor_action(p_action text,p_org uuid default null,p_data jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$select visitor_private.action(p_action,p_org,p_data)$$;
create function public.visitor_service_action(p_action text,p_org uuid,p_data jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$select visitor_private.service_action(p_action,p_org,p_data)$$;
revoke all on all functions in schema visitor_private from public,anon,authenticated,service_role;
grant execute on function visitor_private.action(text,uuid,jsonb) to authenticated;
grant execute on function visitor_private.service_action(text,uuid,jsonb) to service_role;
revoke all on function public.visitor_action(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.visitor_action(text,uuid,jsonb) to authenticated;
revoke all on function public.visitor_service_action(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.visitor_service_action(text,uuid,jsonb) to service_role;
commit;
