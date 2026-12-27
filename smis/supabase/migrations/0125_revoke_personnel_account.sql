-- ยกเลิกการเชื่อมบัญชี (อนุมัติผิดคน) / ถอนสิทธิ์ (ไม่ใช่บุคลากร)
alter table public.lao_personnel_join_requests add column if not exists before_data jsonb;
alter table public.lao_personnel_join_requests add column if not exists after_data jsonb;

-- เก็บข้อมูลทะเบียนก่อนและหลังอนุมัติ
do $patch$
declare d text := pg_get_functiondef('public.lao_review_personnel_join_request(uuid,text,uuid,text,text,text,text,text,text,text,text,text)'::regprocedure);
  t text[][] := array[
    array['returning id into v_personnel_id;', 'returning id into v_personnel_id;
    update public.lao_personnel_join_requests set before_data=''{"created":true}'' where id=v_req.id;'],
    array['else(\s+)update public\.lao_personnel(\s+)set', 'else\1update public.lao_personnel_join_requests set before_data=(select to_jsonb(x) from public.lao_personnel x where x.id=v_personnel_id) where id=v_req.id;\1update public.lao_personnel\2set'],
    array['review_data=v_final,', 'review_data=v_final,
    after_data=(select to_jsonb(x) from public.lao_personnel x where x.id=v_personnel_id),']];
  i int;
begin
  for i in 1..3 loop
    if d !~ t[i][1] then raise exception 'patch target % missing',i; end if;
    d:=regexp_replace(d,t[i][1],t[i][2]);
  end loop;
  execute d;
end $patch$;

create or replace function public.lao_revoke_personnel_account(p_personnel_id uuid, p_mode text)
returns jsonb language plpgsql security definer set search_path=public,auth as $f$
declare
  v_uid uuid := (select auth.uid()); p public.lao_personnel; v_user uuid; v_org uuid; v_email text;
  v_req public.lao_personnel_join_requests; v_cur jsonb; v_new jsonb; k text; fk record; v_used boolean := false; v_found boolean;
  v_deleted boolean := false; v_auth int;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_mode not in ('relink','remove') then raise exception 'Invalid mode'; end if;
  select * into p from public.lao_personnel where id=p_personnel_id for update;
  if not found or not public.lao_can_review_personnel_join(p.school_id) then raise exception 'Access denied'; end if;
  select user_id into v_user from public.lao_personnel_accounts where personnel_id=p.id;
  if v_user is null then raise exception 'รายการนี้ยังไม่ได้เชื่อมบัญชี'; end if;
  if v_user=v_uid then raise exception 'ยกเลิกบัญชีของตัวเองไม่ได้'; end if;
  if exists(select 1 from public.lao_memberships m join public.lao_membership_roles mr on mr.membership_id=m.id
      join public.lao_roles r on r.id=mr.role_id where m.user_id=v_user and m.school_id=p.school_id and m.status='active' and r.code='school_admin')
  then raise exception 'บัญชีนี้เป็นผู้ดูแลโรงเรียน ยกเลิกจากหน้านี้ไม่ได้'; end if;
  select organization_id into v_org from public.lao_schools where id=p.school_id;
  select lower(email) into v_email from auth.users where id=v_user;

  delete from public.lao_personnel_accounts where personnel_id=p.id;
  delete from public.lao_membership_roles where membership_id in (select id from public.lao_memberships where user_id=v_user and school_id=p.school_id);
  update public.lao_memberships set status=case when p_mode='remove' then 'rejected' else 'ended' end, ended_at=now()
    where user_id=v_user and school_id=p.school_id and status in ('pending','active','suspended');
  update public.lao_personnel_authorities set is_active=false, updated_at=now() where school_id=p.school_id and user_id=v_user and is_active;
  get diagnostics v_auth = row_count;
  update public.lao_work_authorities set is_active=false, updated_at=now() where school_id=p.school_id and user_id=v_user and is_active;

  select * into v_req from public.lao_personnel_join_requests
    where school_id=p.school_id and user_id=v_user and personnel_id=p.id and status='approved' order by reviewed_at desc limit 1;

  -- คืนเฉพาะช่องที่ยังเป็นค่าที่การอนุมัติเขียนไว้ (ไม่ทับการแก้ไขภายหลัง)
  v_cur:=to_jsonb(p); v_new:=v_cur;
  if v_req.before_data is not null and not (v_req.before_data ? 'created') then
    foreach k in array array['prefix','first_name_th','last_name_th','personnel_type','position_title','academic_standing','employee_no','email','phone','employment_status'] loop
      if v_cur->k is not distinct from v_req.after_data->k then v_new:=jsonb_set(v_new,array[k],coalesce(v_req.before_data->k,'null'::jsonb)); end if;
    end loop;
  end if;
  -- อีเมลของบัญชีที่ถูกยกเลิกต้องไม่ค้างในทะเบียน มิฉะนั้นจะเข้าร่วมอัตโนมัติได้อีก
  if lower(v_new->>'email')=v_email then v_new:=jsonb_set(v_new,'{email}','null'::jsonb); end if;
  update public.lao_personnel set prefix=v_new->>'prefix', first_name_th=v_new->>'first_name_th', last_name_th=v_new->>'last_name_th',
    personnel_type=v_new->>'personnel_type', position_title=v_new->>'position_title', academic_standing=v_new->>'academic_standing',
    employee_no=v_new->>'employee_no', email=v_new->>'email', phone=v_new->>'phone', employment_status=v_new->>'employment_status',
    updated_by=v_uid, updated_at=now() where id=p.id;

  if v_req.id is not null then
    update public.lao_personnel_join_requests set
      status=case when p_mode='relink' then 'pending_review' else 'rejected' end,
      rejection_reason=case when p_mode='remove' then 'ถอนสิทธิ์: ไม่ใช่บุคลากรของโรงเรียน' end,
      reviewed_by=case when p_mode='remove' then v_uid end, reviewed_at=case when p_mode='remove' then now() end,
      personnel_id=null, membership_id=null, before_data=null, after_data=null
    where id=v_req.id;
  end if;

  -- รายชื่อที่สร้างจากคำขอนี้: ลบได้เมื่อไม่มีข้อมูลอื่นผูกอยู่
  if v_req.before_data ? 'created' then
    for fk in select c.conrelid::regclass as tbl, a.attname as col from pg_constraint c
      join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1]
      where c.contype='f' and c.confrelid='public.lao_personnel'::regclass and c.conrelid<>'public.lao_personnel_join_requests'::regclass loop
      execute format('select exists(select 1 from %s where %I=$1)',fk.tbl,fk.col) into v_found using p.id;
      v_used:=v_used or v_found;
    end loop;
    if not v_used then delete from public.lao_personnel where id=p.id; v_deleted:=true; end if;
  end if;

  insert into public.lao_audit_logs(organization_id,school_id,actor_user_id,action,entity_type,entity_id,after_data)
  values(v_org,p.school_id,v_uid,case when p_mode='relink' then 'personnel_account_unlinked' else 'personnel_account_removed' end,
    'personnel',p.id::text,jsonb_build_object('user_id',v_user,'email',v_email,'before',to_jsonb(p),'deleted',v_deleted));
  return jsonb_build_object('returned_to_pending',p_mode='relink' and v_req.id is not null,'deleted',v_deleted,'authorities_off',v_auth);
end $f$;
revoke all on function public.lao_revoke_personnel_account(uuid,text) from public,anon;
grant execute on function public.lao_revoke_personnel_account(uuid,text) to authenticated;
