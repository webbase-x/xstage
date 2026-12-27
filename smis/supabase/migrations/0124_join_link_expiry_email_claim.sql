-- ลิงก์เชิญมีอายุ/สร้างใหม่ได้, เข้าร่วมอัตโนมัติด้วยอีเมลที่แจ้งไว้ในทะเบียน, อนุมัติไม่ล้างข้อมูลเดิม
alter table public.lao_personnel_join_links add column if not exists expires_at timestamptz;
update public.lao_personnel_join_links set expires_at=now()+interval '7 days' where is_active and expires_at is null;

drop function if exists public.lao_set_personnel_join_open(uuid,boolean);
create or replace function public.lao_set_personnel_join_open(p_school_id uuid, p_is_active boolean, p_days integer default 7, p_new_link boolean default false)
returns jsonb language plpgsql security definer set search_path=public as $f$
declare
  v_uid uuid := (select auth.uid()); v_org uuid; v_link public.lao_personnel_join_links;
  v_token text := replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  v_exp timestamptz := now()+make_interval(days=>least(greatest(coalesce(p_days,7),1),30));
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not public.lao_can_manage_personnel_intake(p_school_id) then raise exception 'Access denied'; end if;
  select organization_id into v_org from public.lao_schools where id=p_school_id;
  if v_org is null then raise exception 'School not found'; end if;
  insert into public.lao_personnel_join_links(school_id,public_token,is_active,created_by,updated_by,opened_at,closed_at,expires_at)
  values(p_school_id,v_token,p_is_active,v_uid,v_uid,case when p_is_active then now() end,case when p_is_active then null else now() end,case when p_is_active then v_exp end)
  on conflict(school_id) do update set
    public_token=case when p_new_link then excluded.public_token else public.lao_personnel_join_links.public_token end,
    is_active=excluded.is_active, updated_by=v_uid,
    opened_at=case when excluded.is_active then now() else public.lao_personnel_join_links.opened_at end,
    closed_at=case when excluded.is_active then null else now() end,
    expires_at=case when excluded.is_active then v_exp else public.lao_personnel_join_links.expires_at end
  returning * into v_link;
  insert into public.lao_audit_logs(organization_id,school_id,actor_user_id,action,entity_type,entity_id,after_data)
  values(v_org,p_school_id,v_uid,case when p_is_active then 'personnel_join_opened' else 'personnel_join_closed' end,
    'personnel_join_link',v_link.id::text,jsonb_build_object('is_active',v_link.is_active,'expires_at',v_link.expires_at,'new_link',p_new_link));
  return public.lao_personnel_join_settings(p_school_id);
end $f$;
revoke all on function public.lao_set_personnel_join_open(uuid,boolean,integer,boolean) from public,anon;
grant execute on function public.lao_set_personnel_join_open(uuid,boolean,integer,boolean) to authenticated;

create or replace function public.lao_public_personnel_join_link(p_token text)
returns jsonb language plpgsql stable security definer set search_path=public as $f$
declare v_link public.lao_personnel_join_links; v_school public.lao_schools; v_expired boolean;
begin
  select * into v_link from public.lao_personnel_join_links where public_token=nullif(btrim(p_token),'') limit 1;
  if not found then return jsonb_build_object('valid',false,'reason','not_found'); end if;
  select * into v_school from public.lao_schools where id=v_link.school_id;
  if not coalesce(v_school.is_active,false) then return jsonb_build_object('valid',false,'reason','school_inactive'); end if;
  v_expired:=coalesce(v_link.expires_at<now(),false);
  return jsonb_build_object('valid',v_link.is_active and not v_expired,
    'reason',case when not v_link.is_active then 'closed' when v_expired then 'expired' end,
    'school_id',v_school.id,'school_name',v_school.name_th,'school_short_name',v_school.short_name);
end $f$;

create or replace function public.lao_personnel_join_settings(p_school_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $f$
declare v_link public.lao_personnel_join_links; v_pending bigint;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  if not public.lao_can_manage_personnel_intake(p_school_id) then raise exception 'Access denied'; end if;
  select * into v_link from public.lao_personnel_join_links where school_id=p_school_id;
  select count(*) into v_pending from public.lao_personnel_join_requests r where r.school_id=p_school_id and r.status='pending_review';
  return jsonb_build_object('is_active',coalesce(v_link.is_active and coalesce(v_link.expires_at>now(),true),false),
    'expired',coalesce(v_link.is_active and v_link.expires_at<now(),false),'expires_at',v_link.expires_at,
    'token',v_link.public_token,'opened_at',v_link.opened_at,'closed_at',v_link.closed_at,'pending_count',v_pending);
end $f$;

create or replace function public.lao_join_request_check_expiry()
returns trigger language plpgsql security definer set search_path='' as $f$
begin
  if exists(select 1 from public.lao_personnel_join_links l where l.id=new.link_id and l.expires_at<now()) then
    raise exception 'ลิงก์เชิญหมดอายุแล้ว กรุณาขอลิงก์ใหม่จากโรงเรียน';
  end if;
  return new;
end $f$;
revoke all on function public.lao_join_request_check_expiry() from public,anon,authenticated;
drop trigger if exists lao_join_request_expiry on public.lao_personnel_join_requests;
create trigger lao_join_request_expiry before insert on public.lao_personnel_join_requests
for each row execute function public.lao_join_request_check_expiry();

-- เข้าร่วมอัตโนมัติ: อีเมลที่พิสูจน์ความเป็นเจ้าของแล้ว (Google หรือลิงก์ในอีเมล) ตรงกับทะเบียน
create or replace function public.lao_claim_personnel_by_email(p_token text, p_dry_run boolean default true)
returns jsonb language plpgsql security definer set search_path=public,auth as $f$
declare
  v_uid uuid := (select auth.uid()); v_link public.lao_personnel_join_links; v_org uuid;
  v_email text; v_confirmed timestamptz; p public.lao_personnel; v_role text; v_member uuid; v_name text;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from jsonb_array_elements(coalesce((select auth.jwt())->'amr','[]'::jsonb)) a
                where a->>'method' in ('otp','magiclink','oauth')) then return jsonb_build_object('matched',false); end if;
  select lower(email),email_confirmed_at into v_email,v_confirmed from auth.users where id=v_uid;
  if v_email is null or v_confirmed is null then return jsonb_build_object('matched',false); end if;
  select * into v_link from public.lao_personnel_join_links
    where public_token=nullif(btrim(p_token),'') and is_active and (expires_at is null or expires_at>now());
  if not found then return jsonb_build_object('matched',false); end if;
  select organization_id into v_org from public.lao_schools where id=v_link.school_id and is_active;
  if v_org is null then return jsonb_build_object('matched',false); end if;

  select * into p from public.lao_personnel where school_id=v_link.school_id and lower(email)=v_email for update;
  -- ผู้บริหารได้สิทธิ์สูง จึงต้องให้คนอนุมัติเอง
  if not found or (select count(*) from public.lao_personnel z where z.school_id=v_link.school_id and lower(z.email)=v_email)<>1 or p.employment_status<>'active' or p.personnel_type='executive' then return jsonb_build_object('matched',false); end if;
  if exists(select 1 from public.lao_personnel_accounts a where a.personnel_id=p.id or (a.school_id=v_link.school_id and a.user_id=v_uid))
     or exists(select 1 from public.lao_memberships m where m.user_id=v_uid and m.school_id=v_link.school_id and m.status in ('active','suspended'))
  then return jsonb_build_object('matched',false); end if;

  v_name:=concat_ws(' ',p.prefix,p.first_name_th,p.last_name_th);
  if p_dry_run then return jsonb_build_object('matched',true,'name',v_name); end if;

  v_role:=case when p.personnel_type='teacher' then 'teacher' else 'staff' end;
  insert into public.lao_personnel_accounts(personnel_id,school_id,user_id,linked_by) values(p.id,v_link.school_id,v_uid,v_uid);
  select id into v_member from public.lao_memberships where user_id=v_uid and school_id=v_link.school_id and status='pending' limit 1;
  if v_member is null then
    insert into public.lao_memberships(user_id,organization_id,school_id,requested_role_code,status,requested_at,reviewed_at)
    values(v_uid,v_org,v_link.school_id,v_role,'active',now(),now()) returning id into v_member;
  else
    update public.lao_memberships set requested_role_code=v_role,status='active',reviewed_at=now(),ended_at=null where id=v_member;
  end if;
  delete from public.lao_membership_roles where membership_id=v_member;
  insert into public.lao_membership_roles(membership_id,role_id,granted_by) select v_member,id,v_uid from public.lao_roles where code=v_role;
  insert into public.lao_profiles(user_id,prefix,first_name_th,last_name_th,display_name,phone,status)
  values(v_uid,p.prefix,p.first_name_th,p.last_name_th,v_name,p.phone,'active')
  on conflict(user_id) do update set prefix=excluded.prefix,first_name_th=excluded.first_name_th,last_name_th=excluded.last_name_th,
    display_name=excluded.display_name,phone=coalesce(excluded.phone,public.lao_profiles.phone),status='active',updated_at=now();
  update public.lao_personnel_join_requests set status='approved',reviewed_at=now(),personnel_id=p.id,membership_id=v_member
    where school_id=v_link.school_id and user_id=v_uid and status='pending_review';
  insert into public.lao_audit_logs(organization_id,school_id,actor_user_id,action,entity_type,entity_id,after_data)
  values(v_org,v_link.school_id,v_uid,'personnel_join_email_matched','personnel',p.id::text,jsonb_build_object('role_code',v_role,'email',v_email));
  insert into public.lao_notifications(user_id,organization_id,school_id,notification_type,title,body,entity_type,entity_id)
  select distinct m.user_id,v_org,v_link.school_id,'personnel_join_approved','มีบุคลากรเข้าร่วมด้วยอีเมลที่แจ้งไว้',
    v_name||' เชื่อมบัญชีอัตโนมัติแล้ว','personnel',p.id::text
  from public.lao_memberships m join public.lao_membership_roles mr on mr.membership_id=m.id join public.lao_roles r on r.id=mr.role_id
  where m.school_id=v_link.school_id and m.status='active' and r.code='school_admin';
  return jsonb_build_object('matched',true,'joined',true,'name',v_name);
end $f$;
revoke all on function public.lao_claim_personnel_by_email(text,boolean) from public,anon;
grant execute on function public.lao_claim_personnel_by_email(text,boolean) to authenticated;

-- อนุมัติคนเดิม: ช่องที่เว้นว่างต้องคงข้อมูลในทะเบียน ไม่ถูกล้าง
do $patch$
declare d text := pg_get_functiondef('public.lao_review_personnel_join_request(uuid,text,uuid,text,text,text,text,text,text,text,text,text)'::regprocedure);
  t text[][] := array[
    array['prefix=nullif\(btrim\(p_prefix\),''''\),(\s+)first_name_th=', 'prefix=coalesce(nullif(btrim(p_prefix),''''),prefix),\1first_name_th='],
    array['personnel_type=p_personnel_type,', 'personnel_type=case when personnel_type=''other'' then p_personnel_type else personnel_type end,'],
    array['position_title=nullif\(btrim\(p_position_title\),''''\),(\s+)academic_standing=nullif\(btrim\(p_academic_standing\),''''\),', 'position_title=coalesce(nullif(btrim(p_position_title),''''),position_title),\1academic_standing=coalesce(nullif(btrim(p_academic_standing),''''),academic_standing),'],
    array['v_role_code:=case p_personnel_type', 'v_role_code:=case (select personnel_type from public.lao_personnel where id=v_personnel_id)']];
  i int;
begin
  for i in 1..4 loop
    if d !~ t[i][1] then raise exception 'patch target % missing',i; end if;
    d:=regexp_replace(d,t[i][1],t[i][2]);
  end loop;
  execute d;
end $patch$;
