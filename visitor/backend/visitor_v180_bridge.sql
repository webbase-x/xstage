-- VISITOR v1.8.0: card-reader Bridge devices. Additive. Apply after visitor_v170_service_flow.sql.
-- A device token acts only for the staff member who paired it, and only to read settings and register a chip card.
begin;
create table visitor_private.bridge_devices (
 id uuid primary key default gen_random_uuid(), org_id uuid not null, user_id uuid not null,
 token_hash text not null unique, label text not null default 'Bridge',
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '30 days',
 revoked boolean not null default false, last_seen_at timestamptz,
 foreign key(org_id,user_id) references visitor_private.memberships(org_id,user_id) on delete cascade
);
alter table visitor_private.bridge_devices enable row level security;
revoke all on visitor_private.bridge_devices from public,anon,authenticated;

create function visitor_private.bridge_manage(p_action text,p_org uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); token text; d visitor_private.bridge_devices%rowtype;
begin
 if u is null then raise exception 'google_required' using errcode='42501'; end if;
 if p_action='revoke' then
  update visitor_private.bridge_devices set revoked=true where id=(p_data->>'id')::uuid and user_id=u;
  return jsonb_build_object('ok',found);
 end if;
 if p_action<>'pair' or coalesce(visitor_private.role_for(p_org,u),'') not in ('owner','admin','guard') then raise exception 'forbidden' using errcode='42501'; end if;
 if (select count(*) from visitor_private.bridge_devices where org_id=p_org and user_id=u and not revoked and expires_at>now())>=10 then raise exception 'device_limit'; end if;
 token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into visitor_private.bridge_devices(org_id,user_id,token_hash,label) values(p_org,u,visitor_private.hash_token(token),coalesce(nullif(visitor_private.safe_text(p_data->>'label',60),''),'Bridge')) returning * into d;
 perform visitor_private.log_event(p_org,u,'bridge_pair');
 return jsonb_build_object('id',d.id,'token',token,'expires_at',d.expires_at);
end $$;

create function visitor_private.bridge(p_token text,p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d visitor_private.bridge_devices%rowtype; o visitor_private.organizations%rowtype;
 v visitor_private.visits%rowtype; res jsonb; name_value text; rid uuid; captured timestamptz;
 old_sub text:=current_setting('request.jwt.claim.sub',true); old_claims text:=current_setting('request.jwt.claims',true);
begin
 select * into d from visitor_private.bridge_devices where token_hash=visitor_private.hash_token(coalesce(p_token,'')) and not revoked and expires_at>now();
 if not found or coalesce(visitor_private.role_for(d.org_id,d.user_id),'') not in ('owner','admin','guard') then raise exception 'bridge_unauthorized' using errcode='42501'; end if;
 select * into o from visitor_private.organizations where id=d.org_id;
 update visitor_private.bridge_devices set last_seen_at=now() where id=d.id;
 if p_action='config' then
  return jsonb_build_object('org_id',o.id,'org_name',o.name,'auto_print',o.auto_print,'require_recipient',o.require_recipient);
 end if;
 if p_action<>'checkin' then raise exception 'unknown_action'; end if;
 if o.require_recipient then return jsonb_build_object('needs_recipient',true); end if;
 name_value:=visitor_private.safe_text(p_data->>'visitor_name',120); rid:=(p_data->>'request_id')::uuid;
 perform pg_advisory_xact_lock(hashtextextended(o.id::text||name_value,3));
 select * into v from visitor_private.visits where org_id=o.id and visitor_name=name_value and checked_out_at is null and checked_in_at>now()-interval '24 hours' and id<>rid order by checked_in_at desc limit 1;
 if found then return jsonb_build_object('id',v.id,'pass_no',v.pass_no,'duplicate',true); end if;
 -- Reuse the normal check-in validation, audit and operator snapshot as the pairing staff member.
 perform set_config('request.jwt.claim.sub',d.user_id::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',d.user_id,'role','authenticated','app_metadata',jsonb_build_object('provider','google'))::text,true);
 res:=visitor_private.action('checkin',o.id,jsonb_build_object('visitor_name',name_value,'purpose','ไม่ระบุ','source','SMARTCARD','auto',true,'request_id',rid));
 perform set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
 perform set_config('request.jwt.claims',coalesce(old_claims,''),true);
 -- A record held while offline keeps the time the card was read (at most 24 hours back).
 captured:=(p_data->>'captured_at')::timestamptz;
 if captured is not null and captured<now() and captured>now()-interval '24 hours' and not coalesce((res->>'existing')::boolean,false) then
  update visitor_private.visits set checked_in_at=captured where org_id=o.id and id=(res->>'id')::uuid;
 end if;
 return res||jsonb_build_object('auto_print',o.auto_print,'org_name',o.name);
end $$;

create function public.visitor_bridge(p_token text,p_action text,p_data jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$select visitor_private.bridge(p_token,p_action,p_data)$$;
create function public.visitor_bridge_manage(p_action text,p_org uuid default null,p_data jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$select visitor_private.bridge_manage(p_action,p_org,p_data)$$;
revoke all on function visitor_private.bridge(text,text,jsonb),visitor_private.bridge_manage(text,uuid,jsonb),public.visitor_bridge(text,text,jsonb),public.visitor_bridge_manage(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant usage on schema visitor_private to anon;
grant execute on function visitor_private.bridge(text,text,jsonb),public.visitor_bridge(text,text,jsonb) to anon,authenticated;
grant execute on function visitor_private.bridge_manage(text,uuid,jsonb),public.visitor_bridge_manage(text,uuid,jsonb) to authenticated;
commit;
