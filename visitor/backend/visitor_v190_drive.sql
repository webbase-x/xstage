-- VISITOR v1.9.0: optional uploads to the organization admin's Google Drive. Additive.
begin;
create table visitor_private.drive_config (
 org_id uuid primary key references visitor_private.organizations(id) on delete cascade,
 token_enc text, email text, folder_id text, connected_at timestamptz,
 ocr_enabled boolean not null default true,
 card_mode text not null default 'none' check(card_mode in ('none','masked')),
 text_mode text not null default 'name' check(text_mode in ('name','full')),
 store_face boolean not null default true,
 retention_days int not null default 90 check(retention_days in (30,90,365))
);
create table visitor_private.drive_files (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references visitor_private.organizations(id) on delete cascade,
 visit_id uuid not null, kind text not null check(kind in ('face','card','text')), file_id text not null,
 expires_at timestamptz not null, unique(visit_id,kind)
);
create table visitor_private.drive_states (
 state_hash text primary key, org_id uuid not null, user_id uuid not null, expires_at timestamptz not null default now()+interval '10 minutes'
);
alter table visitor_private.drive_config enable row level security;
alter table visitor_private.drive_files enable row level security;
alter table visitor_private.drive_states enable row level security;
revoke all on visitor_private.drive_config,visitor_private.drive_files,visitor_private.drive_states from public,anon,authenticated;

create function visitor_private.drive_service(p_action text,p_org uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=(p_data->>'user_id')::uuid; r text; c visitor_private.drive_config%rowtype; s visitor_private.drive_states%rowtype; res jsonb;
begin
 if p_action='state_take' then
  delete from visitor_private.drive_states where state_hash=p_data->>'state_hash' and expires_at>now() returning * into s;
  if not found then raise exception 'invalid_state'; end if;
  return jsonb_build_object('org_id',s.org_id,'user_id',s.user_id);
 end if;
 r:=coalesce(visitor_private.role_for(p_org,u),'');
 if r not in ('owner','admin','guard') then raise exception 'forbidden' using errcode='42501'; end if;
 if p_action in ('save_settings','state_new','connect','disconnect') and r not in ('owner','admin') then raise exception 'forbidden' using errcode='42501'; end if;
 insert into visitor_private.drive_config(org_id) values(p_org) on conflict do nothing;
 if p_action='get' then
  select * into c from visitor_private.drive_config where org_id=p_org;
  return to_jsonb(c)||jsonb_build_object('role',r);
 elsif p_action='save_settings' then
  update visitor_private.drive_config set ocr_enabled=(p_data->>'ocr_enabled')::boolean, card_mode=p_data->>'card_mode',
   text_mode=p_data->>'text_mode', store_face=(p_data->>'store_face')::boolean, retention_days=(p_data->>'retention_days')::int where org_id=p_org;
 elsif p_action='state_new' then
  delete from visitor_private.drive_states where expires_at<now();
  insert into visitor_private.drive_states(state_hash,org_id,user_id) values(p_data->>'state_hash',p_org,u);
 elsif p_action='connect' then
  update visitor_private.drive_config set token_enc=p_data->>'token_enc',email=left(p_data->>'email',200),folder_id=p_data->>'folder_id',connected_at=now() where org_id=p_org;
 elsif p_action='disconnect' then
  update visitor_private.drive_config set token_enc=null,email=null,folder_id=null,connected_at=null where org_id=p_org;
  delete from visitor_private.drive_files where org_id=p_org;
 elsif p_action='claim_upload' then
  if not exists(select 1 from visitor_private.visits where org_id=p_org and id=(p_data->>'visit_id')::uuid and checked_in_at>now()-interval '15 minutes') then raise exception 'invalid_visit'; end if;
 elsif p_action='file_add' then
  insert into visitor_private.drive_files(org_id,visit_id,kind,file_id,expires_at)
   values(p_org,(p_data->>'visit_id')::uuid,p_data->>'kind',p_data->>'file_id',now()+make_interval(days=>(p_data->>'days')::int))
   on conflict(visit_id,kind) do nothing;
  return jsonb_build_object('added',found);
 elsif p_action='file_get' then
  select jsonb_build_object('file_id',file_id) into res from visitor_private.drive_files where org_id=p_org and visit_id=(p_data->>'visit_id')::uuid and kind=p_data->>'kind' and expires_at>now();
  return coalesce(res,'{}'::jsonb);
 elsif p_action='expired' then
  select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into res from (select id,file_id from visitor_private.drive_files where org_id=p_org and expires_at<=now() limit 10)q;
  return res;
 elsif p_action='file_del' then
  delete from visitor_private.drive_files where org_id=p_org and id=(p_data->>'id')::uuid;
 else raise exception 'unknown_action';
 end if;
 return jsonb_build_object('ok',true);
end $$;
create function public.visitor_drive_service(p_action text,p_org uuid default null,p_data jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$select visitor_private.drive_service(p_action,p_org,p_data)$$;
revoke all on function visitor_private.drive_service(text,uuid,jsonb),public.visitor_drive_service(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function visitor_private.drive_service(text,uuid,jsonb),public.visitor_drive_service(text,uuid,jsonb) to service_role;
commit;
