-- ห้องตัวเอง: เช็ก/แก้ได้ทุกวัน · สายชั้นเดียวกัน: เฉพาะวันนี้
-- ห้องอื่น: เฉพาะวันนี้และยังไม่มีคนอื่นเช็ก · ผู้ดูแล: ได้ทั้งหมด
drop function public.lao_attendance_roster(uuid);

create function public.lao_attendance_roster(p_school_id uuid)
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
         when exists(select 1 from mine where g=e.grade_level) then 'grade' else 'other' end,
    v_admin
  from public.lao_student_term_enrollments e
  join public.lao_students s on s.id=e.student_id
  left join public.lao_student_school_records sr on sr.school_id=e.school_id and sr.student_id=e.student_id
  left join public.lao_class_numbers n on n.school_id=e.school_id and n.academic_year_id=e.academic_year_id
    and n.grade_level=e.grade_level and n.classroom=e.classroom and n.student_id=e.student_id
  where e.school_id=p_school_id and e.term_id=v_term and e.lec_presence_status='present'
    and e.grade_level is not null and e.classroom is not null;
end $f$;

create function public.lao_attendance_can_edit(p_school_id uuid, p_date date, p_grade_level text, p_classroom text, p_scope text, p_admin boolean)
returns boolean language sql stable security definer set search_path=public as $f$
  select p_date<=(now() at time zone 'Asia/Bangkok')::date and (
    p_admin or p_scope='own' or (p_date=(now() at time zone 'Asia/Bangkok')::date and (
      p_scope='grade' or not exists(select 1 from public.lao_attendance_records a
        where a.school_id=p_school_id and a.att_date=p_date and a.grade_level=p_grade_level and a.classroom=p_classroom
          and a.recorded_by is distinct from auth.uid()))))
$f$;

-- ชื่อผู้บันทึกล่าสุดของห้องในวันนั้น
create function public.lao_attendance_recorder(p_school_id uuid, p_date date, p_grade_level text, p_classroom text)
returns text language sql stable security definer set search_path=public as $f$
  select coalesce(
    (select concat_ws('',p.prefix,p.first_name_th,' ',p.last_name_th) from public.lao_personnel_accounts pa
      join public.lao_personnel p on p.id=pa.personnel_id where pa.school_id=p_school_id and pa.user_id=a.recorded_by limit 1),
    (select display_name from public.lao_profiles where user_id=a.recorded_by),
    'ผู้ดูแล')
  from public.lao_attendance_records a
  where a.school_id=p_school_id and a.att_date=p_date and a.grade_level=p_grade_level and a.classroom=p_classroom
  order by a.updated_at desc limit 1
$f$;

create or replace function public.lao_attendance_overview(p_school_id uuid, p_date date)
returns jsonb language sql stable security definer set search_path=public as $f$
  with r as (
    select x.*,a.status from public.lao_attendance_roster(p_school_id) x
    left join public.lao_attendance_records a on a.school_id=p_school_id and a.att_date=p_date and a.student_id=x.student_id
  ), rooms as (
    select grade_level,classroom,scope,is_admin,count(*) total,count(status) marked,
      count(*) filter (where status='absent') absent,count(*) filter (where status='leave') on_leave,
      count(*) filter (where status='sick') sick,count(*) filter (where status='late') late,
      case when is_admin or scope<>'other' then coalesce(jsonb_agg(jsonb_build_object('class_no',class_no,'full_name',full_name,'status',status) order by class_no)
        filter (where status<>'present'),'[]'::jsonb) else '[]'::jsonb end not_present,
      public.lao_attendance_recorder(p_school_id,p_date,grade_level,classroom) recorded_by
    from r group by grade_level,classroom,scope,is_admin
  )
  select jsonb_build_object('is_admin',public.lao_is_local_school_admin(p_school_id),
    'rooms',coalesce(jsonb_agg(to_jsonb(rooms) order by
    case when grade_level like 'อนุบาล%' then 0 when grade_level like 'ประถม%' then 1 else 2 end,
    grade_level,length(classroom),classroom),'[]'::jsonb)) from rooms
$f$;

create or replace function public.lao_attendance_room(p_school_id uuid, p_date date, p_grade_level text, p_classroom text)
returns jsonb language sql stable security definer set search_path=public as $f$
  with r as (
    select x.* from public.lao_attendance_roster(p_school_id) x
    where x.grade_level=p_grade_level and x.classroom=p_classroom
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
    raise exception '%',case when p_date<(now() at time zone 'Asia/Bangkok')::date then 'แก้ย้อนหลังได้เฉพาะครูประจำชั้นห้องนี้หรือผู้ดูแล'
      else 'ห้องนี้มีผู้เช็กแล้ว ให้ครูประจำชั้นหรือผู้ดูแลแก้ไข' end;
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

create or replace function public.lao_attendance_month(p_school_id uuid, p_month date)
returns jsonb language sql stable security definer set search_path=public as $f$
  select jsonb_build_object('items',coalesce(jsonb_agg(jsonb_build_object(
    'grade_level',x.grade_level,'classroom',x.classroom,'class_no',x.class_no,'student_no',x.student_no,'full_name',x.full_name,
    'days',coalesce((select jsonb_object_agg(extract(day from a.att_date)::int,a.status) from public.lao_attendance_records a
      where a.school_id=p_school_id and a.student_id=x.student_id
        and a.att_date>=date_trunc('month',p_month)::date and a.att_date<(date_trunc('month',p_month)+interval '1 month')::date),'{}'::jsonb))
    order by case when x.grade_level like 'อนุบาล%' then 0 when x.grade_level like 'ประถม%' then 1 else 2 end,
      x.grade_level,length(x.classroom),x.classroom,x.class_no nulls last,x.full_name),'[]'::jsonb))
  from public.lao_attendance_roster(p_school_id) x
  where x.is_admin or x.scope='own'
$f$;

revoke execute on function public.lao_attendance_roster(uuid), public.lao_attendance_can_edit(uuid,date,text,text,text,boolean),
  public.lao_attendance_recorder(uuid,date,text,text) from public, anon, authenticated;
