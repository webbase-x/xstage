-- เช็กแทนนอกสายชั้นต้องได้รับมอบหมาย: ครูประจำชั้น (กำหนดช่วง) ครูสายชั้น (เฉพาะวันนี้) ผู้ดูแล (ทุกแบบ)
create table public.lao_attendance_delegations(
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.lao_schools(id) on delete cascade,
  grade_level text not null,
  classroom text not null,
  personnel_id uuid not null references public.lao_personnel(id) on delete cascade,
  starts_on date not null,
  ends_on date not null check (ends_on>=starts_on),
  granted_by uuid not null,
  created_at timestamptz not null default now()
);
create index on public.lao_attendance_delegations(school_id,personnel_id,ends_on);
alter table public.lao_attendance_delegations enable row level security;
revoke all on public.lao_attendance_delegations from anon, authenticated;

-- ครูที่ล็อกอินอยู่ได้รับมอบหมายห้องนี้และยังไม่หมดเวลา (p_date = วันที่จะแก้ ถ้าระบุ)
create function public.lao_attendance_delegated(p_school_id uuid, p_grade_level text, p_classroom text, p_date date)
returns boolean language sql stable security definer set search_path=public as $f$
  select exists(select 1 from public.lao_attendance_delegations d
    where d.school_id=p_school_id and d.grade_level=p_grade_level and d.classroom=p_classroom
      and d.personnel_id=public.lao_my_personnel_id(p_school_id)
      and (now() at time zone 'Asia/Bangkok')::date between d.starts_on and d.ends_on
      and (p_date is null or p_date between d.starts_on and d.ends_on))
$f$;

create or replace function public.lao_attendance_roster(p_school_id uuid)
returns table(student_id uuid, grade_level text, classroom text, class_no int, student_no text, full_name text, scope text, is_admin boolean)
language plpgsql stable security definer set search_path=public as $f$
declare v_year uuid; v_term uuid; v_admin boolean; v_own uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  v_admin:=public.lao_is_local_school_admin(p_school_id);
  v_own:=public.lao_my_personnel_id(p_school_id);
  if not v_admin and not exists(
    select 1 from public.lao_memberships m
    join public.lao_membership_roles mr on mr.membership_id=m.id
    join public.lao_roles r on r.id=mr.role_id
    where m.school_id=p_school_id and m.user_id=auth.uid() and m.status='active' and r.code='teacher'
  ) then raise exception 'Access denied'; end if;
  select e.academic_year_id,e.term_id into v_year,v_term
  from public.lao_student_term_enrollments e
  join public.lao_terms t on t.id=e.term_id
  join public.lao_academic_years y on y.id=e.academic_year_id
  where e.school_id=p_school_id order by y.year_be desc,t.term_no desc limit 1;

  return query
  with mine as (
    select c.grade_label g,c.section_label s from public.lao_homeroom_assignments h
    join public.lao_class_sections c on c.id=h.class_section_id
    where h.school_id=p_school_id and h.academic_year_id=v_year and h.personnel_id=v_own and h.is_active
      and (h.starts_on is null or h.starts_on<=current_date) and (h.ends_on is null or h.ends_on>=current_date)
  )
  select e.student_id,e.grade_level,e.classroom,n.class_no::int,sr.student_no,concat_ws('',s.prefix,s.first_name_th,' ',s.last_name_th),
    case when exists(select 1 from mine where g=e.grade_level and s=e.classroom) then 'own'
         when exists(select 1 from mine where g=e.grade_level) then 'grade'
         when public.lao_attendance_delegated(p_school_id,e.grade_level,e.classroom,null) then 'delegated' else 'other' end,
    v_admin
  from public.lao_student_term_enrollments e
  join public.lao_students s on s.id=e.student_id
  left join public.lao_student_school_records sr on sr.school_id=e.school_id and sr.student_id=e.student_id
  left join public.lao_class_numbers n on n.school_id=e.school_id and n.academic_year_id=e.academic_year_id
    and n.grade_level=e.grade_level and n.classroom=e.classroom and n.student_id=e.student_id
  where e.school_id=p_school_id and e.term_id=v_term and e.lec_presence_status='present'
    and e.grade_level is not null and e.classroom is not null;
end $f$;

create or replace function public.lao_attendance_can_edit(p_school_id uuid, p_date date, p_grade_level text, p_classroom text, p_scope text, p_admin boolean)
returns boolean language sql stable security definer set search_path=public as $f$
  select p_date<=(now() at time zone 'Asia/Bangkok')::date and (
    p_admin or p_scope='own' or (p_scope='grade' and p_date=(now() at time zone 'Asia/Bangkok')::date)
    or public.lao_attendance_delegated(p_school_id,p_grade_level,p_classroom,p_date))
$f$;

create or replace function public.lao_attendance_room(p_school_id uuid, p_date date, p_grade_level text, p_classroom text)
returns jsonb language sql stable security definer set search_path=public as $f$
  with r as (
    select x.* from public.lao_attendance_roster(p_school_id) x
    where x.grade_level=p_grade_level and x.classroom=p_classroom and (x.is_admin or x.scope<>'other')
  )
  select jsonb_build_object(
    'can_edit',coalesce((select public.lao_attendance_can_edit(p_school_id,p_date,p_grade_level,p_classroom,scope,is_admin) from r limit 1),false),
    'recorded_by',public.lao_attendance_recorder(p_school_id,p_date,p_grade_level,p_classroom),
    'students',coalesce((select jsonb_agg(jsonb_build_object('student_id',r.student_id,'class_no',r.class_no,'full_name',r.full_name,'status',a.status)
      order by r.class_no nulls last,r.student_no,r.full_name)
      from r left join public.lao_attendance_records a on a.school_id=p_school_id and a.att_date=p_date and a.student_id=r.student_id),'[]'::jsonb))
$f$;

create or replace function public.lao_attendance_save(p_school_id uuid, p_date date, p_grade_level text, p_classroom text, p_marks jsonb)
returns integer language plpgsql security definer set search_path=public as $f$
declare v_count integer; v_scope text; v_admin boolean;
begin
  if p_date is null or p_date>(now() at time zone 'Asia/Bangkok')::date then raise exception 'เช็กชื่อล่วงหน้าไม่ได้'; end if;
  if exists(select 1 from jsonb_each_text(coalesce(p_marks,'{}'::jsonb)) m where m.value not in ('present','absent','leave','sick','late')) then
    raise exception 'สถานะไม่ถูกต้อง';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(concat_ws('|',p_school_id,p_date,p_grade_level,p_classroom),0));
  select x.scope,x.is_admin into v_scope,v_admin from public.lao_attendance_roster(p_school_id) x
  where x.grade_level=p_grade_level and x.classroom=p_classroom limit 1;
  if v_scope is null then raise exception 'ห้องนี้ไม่มีนักเรียน'; end if;
  if not public.lao_attendance_can_edit(p_school_id,p_date,p_grade_level,p_classroom,v_scope,v_admin) then
    raise exception '%',case when p_date<(now() at time zone 'Asia/Bangkok')::date then 'ไม่มีสิทธิ์แก้ย้อนหลังของห้องนี้'
      else 'ต้องได้รับมอบหมายจากครูประจำชั้น ครูสายชั้น หรือผู้ดูแลก่อน' end;
  end if;
  insert into public.lao_attendance_records(school_id,att_date,student_id,grade_level,classroom,status,recorded_by)
  select p_school_id,p_date,x.student_id,x.grade_level,x.classroom,coalesce(p_marks->>x.student_id::text,'present'),auth.uid()
  from public.lao_attendance_roster(p_school_id) x
  where x.grade_level=p_grade_level and x.classroom=p_classroom
  on conflict (school_id,att_date,student_id) do update set grade_level=excluded.grade_level,classroom=excluded.classroom,
    status=excluded.status,recorded_by=excluded.recorded_by,updated_at=now();
  get diagnostics v_count=row_count;
  return v_count;
end $f$;


-- ข้อมูลการมอบหมายของห้อง: ฉันมอบได้แบบไหน มอบให้ใครได้ และรายการที่ยังไม่หมดเวลา
create function public.lao_attendance_delegation(p_school_id uuid, p_grade_level text, p_classroom text)
returns jsonb language plpgsql stable security definer set search_path=public as $f$
declare v_scope text; v_admin boolean; v_grant text; v_today date:=(now() at time zone 'Asia/Bangkok')::date; v_end date;
begin
  select x.scope,x.is_admin into v_scope,v_admin from public.lao_attendance_roster(p_school_id) x
  where x.grade_level=p_grade_level and x.classroom=p_classroom limit 1;
  v_grant:=case when v_admin or v_scope='own' then 'range' when v_scope='grade' then 'today' end;
  select t.ends_on into v_end from public.lao_terms t join public.lao_academic_years y on y.id=t.academic_year_id
  where y.school_id=p_school_id and v_today between t.starts_on and t.ends_on limit 1;
  return jsonb_build_object('can_grant',v_grant,'today',v_today,'term_end',v_end,
    'teachers',case when v_grant is null then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('personnel_id',p.id,
        'name',concat_ws('',p.prefix,p.first_name_th,' ',p.last_name_th)) order by p.first_name_th,p.last_name_th)
      from public.lao_personnel_accounts pa join public.lao_personnel p on p.id=pa.personnel_id
      where pa.school_id=p_school_id and pa.user_id<>auth.uid() and exists(select 1 from public.lao_memberships m
        join public.lao_membership_roles mr on mr.membership_id=m.id join public.lao_roles r on r.id=mr.role_id
        where m.school_id=p_school_id and m.user_id=pa.user_id and m.status='active' and r.code in ('teacher','school_admin'))),'[]'::jsonb) end,
    'items',case when coalesce(v_scope,'other')='other' and not coalesce(v_admin,false) then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('id',d.id,'name',concat_ws('',p.prefix,p.first_name_th,' ',p.last_name_th),
        'starts_on',d.starts_on,'ends_on',d.ends_on,'can_revoke',v_admin or d.granted_by=auth.uid()) order by d.starts_on,d.created_at)
      from public.lao_attendance_delegations d join public.lao_personnel p on p.id=d.personnel_id
      where d.school_id=p_school_id and d.grade_level=p_grade_level and d.classroom=p_classroom and d.ends_on>=v_today),'[]'::jsonb) end);
end $f$;

create function public.lao_attendance_delegate(p_school_id uuid, p_grade_level text, p_classroom text, p_personnel_id uuid, p_starts date, p_ends date)
returns uuid language plpgsql security definer set search_path=public as $f$
declare v_info jsonb; v_today date:=(now() at time zone 'Asia/Bangkok')::date; v_id uuid;
begin
  v_info:=public.lao_attendance_delegation(p_school_id,p_grade_level,p_classroom);
  if v_info->>'can_grant' is null then raise exception 'ไม่มีสิทธิ์มอบหมายห้องนี้'; end if;
  if p_starts is null or p_ends is null or p_ends<p_starts or p_starts<v_today then raise exception 'ช่วงวันที่ไม่ถูกต้อง'; end if;
  if v_info->>'can_grant'='today' and (p_starts<>v_today or p_ends<>v_today) then raise exception 'ครูในสายชั้นมอบหมายได้เฉพาะวันนี้'; end if;
  if not exists(select 1 from jsonb_array_elements(v_info->'teachers') t where t->>'personnel_id'=p_personnel_id::text) then
    raise exception 'เลือกครูที่สมัครและอนุมัติแล้ว';
  end if;
  delete from public.lao_attendance_delegations where school_id=p_school_id and grade_level=p_grade_level and classroom=p_classroom
    and personnel_id=p_personnel_id and granted_by=auth.uid();
  insert into public.lao_attendance_delegations(school_id,grade_level,classroom,personnel_id,starts_on,ends_on,granted_by)
  values(p_school_id,p_grade_level,p_classroom,p_personnel_id,p_starts,p_ends,auth.uid()) returning id into v_id;
  return v_id;
end $f$;

create function public.lao_attendance_revoke(p_id uuid)
returns void language plpgsql security definer set search_path=public as $f$
begin
  delete from public.lao_attendance_delegations d where d.id=p_id
    and (public.lao_is_local_school_admin(d.school_id) or d.granted_by=auth.uid());
  if not found then raise exception 'ยกเลิกได้เฉพาะผู้มอบหมายหรือผู้ดูแล'; end if;
end $f$;

revoke execute on function public.lao_attendance_delegated(uuid,text,text,date) from public, anon, authenticated;
revoke execute on function public.lao_attendance_delegation(uuid,text,text), public.lao_attendance_delegate(uuid,text,text,uuid,date,date),
  public.lao_attendance_revoke(uuid) from public, anon;
grant execute on function public.lao_attendance_delegation(uuid,text,text), public.lao_attendance_delegate(uuid,text,text,uuid,date,date),
  public.lao_attendance_revoke(uuid) to authenticated;
