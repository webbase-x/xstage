-- เช็กชื่อนักเรียนรายวัน: ผู้ดูแลสถานศึกษาทุกห้อง ครูประจำชั้นเฉพาะห้องของตน
create table public.lao_attendance_records(
  school_id uuid not null references public.lao_schools(id) on delete cascade,
  att_date date not null,
  student_id uuid not null references public.lao_students(id) on delete cascade,
  grade_level text not null,
  classroom text not null,
  status text not null check (status in ('present','absent','leave','sick','late')),
  recorded_by uuid,
  updated_at timestamptz not null default now(),
  primary key (school_id,att_date,student_id)
);
alter table public.lao_attendance_records enable row level security;
revoke all on public.lao_attendance_records from anon, authenticated;

-- ห้องที่ผู้ใช้เช็กชื่อได้ พร้อมรายชื่อนักเรียนที่กำลังเรียนในรอบข้อมูลล่าสุด
create function public.lao_attendance_roster(p_school_id uuid)
returns table(student_id uuid, grade_level text, classroom text, class_no int, student_no text, full_name text)
language plpgsql stable security definer set search_path=public as $f$
declare v_year uuid; v_term uuid; v_admin boolean; v_own uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  v_admin:=public.lao_is_local_school_admin(p_school_id);
  if not v_admin then
    if not exists(select 1 from public.lao_memberships m where m.school_id=p_school_id and m.user_id=auth.uid() and m.status='active') then
      raise exception 'Access denied';
    end if;
    v_own:=public.lao_my_personnel_id(p_school_id);
  end if;
  select e.academic_year_id,e.term_id into v_year,v_term
  from public.lao_student_term_enrollments e
  join public.lao_terms t on t.id=e.term_id
  join public.lao_academic_years y on y.id=e.academic_year_id
  where e.school_id=p_school_id order by y.year_be desc,t.term_no desc limit 1;

  return query
  select e.student_id,e.grade_level,e.classroom,n.class_no::int,sr.student_no,concat_ws('',s.prefix,s.first_name_th,' ',s.last_name_th)
  from public.lao_student_term_enrollments e
  join public.lao_students s on s.id=e.student_id
  left join public.lao_student_school_records sr on sr.school_id=e.school_id and sr.student_id=e.student_id
  left join public.lao_class_numbers n on n.school_id=e.school_id and n.academic_year_id=e.academic_year_id
    and n.grade_level=e.grade_level and n.classroom=e.classroom and n.student_id=e.student_id
  where e.school_id=p_school_id and e.term_id=v_term and e.lec_presence_status='present'
    and e.grade_level is not null and e.classroom is not null
    and (v_admin or exists(
      select 1 from public.lao_homeroom_assignments h
      join public.lao_class_sections c on c.id=h.class_section_id
      where h.school_id=p_school_id and h.academic_year_id=v_year and h.personnel_id=v_own and h.is_active
        and (h.starts_on is null or h.starts_on<=current_date) and (h.ends_on is null or h.ends_on>=current_date)
        and c.grade_label=e.grade_level and c.section_label=e.classroom));
end $f$;

create function public.lao_attendance_overview(p_school_id uuid, p_date date)
returns jsonb language sql stable security definer set search_path=public as $f$
  with r as (
    select x.*,a.status from public.lao_attendance_roster(p_school_id) x
    left join public.lao_attendance_records a on a.school_id=p_school_id and a.att_date=p_date and a.student_id=x.student_id
  ), rooms as (
    select grade_level,classroom,count(*) total,count(status) marked,
      count(*) filter (where status='absent') absent,count(*) filter (where status='leave') on_leave,
      count(*) filter (where status='sick') sick,count(*) filter (where status='late') late,
      coalesce(jsonb_agg(jsonb_build_object('class_no',class_no,'full_name',full_name,'status',status) order by class_no)
        filter (where status<>'present'),'[]'::jsonb) not_present
    from r group by grade_level,classroom
  )
  select jsonb_build_object('rooms',coalesce(jsonb_agg(to_jsonb(rooms) order by
    case when grade_level like 'อนุบาล%' then 0 when grade_level like 'ประถม%' then 1 else 2 end,
    grade_level,length(classroom),classroom),'[]'::jsonb)) from rooms
$f$;

create function public.lao_attendance_room(p_school_id uuid, p_date date, p_grade_level text, p_classroom text)
returns jsonb language sql stable security definer set search_path=public as $f$
  select jsonb_build_object('students',coalesce(jsonb_agg(jsonb_build_object(
    'student_id',x.student_id,'class_no',x.class_no,'full_name',x.full_name,'status',a.status)
    order by x.class_no nulls last,x.student_no,x.full_name),'[]'::jsonb))
  from public.lao_attendance_roster(p_school_id) x
  left join public.lao_attendance_records a on a.school_id=p_school_id and a.att_date=p_date and a.student_id=x.student_id
  where x.grade_level=p_grade_level and x.classroom=p_classroom
$f$;

-- p_marks: {student_id: สถานะ} เฉพาะคนที่ไม่ใช่ "มา"
create function public.lao_attendance_save(p_school_id uuid, p_date date, p_grade_level text, p_classroom text, p_marks jsonb)
returns integer language plpgsql security definer set search_path=public as $f$
declare v_count integer;
begin
  if p_date is null or p_date>(now() at time zone 'Asia/Bangkok')::date then raise exception 'เช็กชื่อล่วงหน้าไม่ได้'; end if;
  if exists(select 1 from jsonb_each_text(coalesce(p_marks,'{}'::jsonb)) m where m.value not in ('present','absent','leave','sick','late')) then
    raise exception 'สถานะไม่ถูกต้อง';
  end if;
  insert into public.lao_attendance_records(school_id,att_date,student_id,grade_level,classroom,status,recorded_by)
  select p_school_id,p_date,x.student_id,x.grade_level,x.classroom,coalesce(p_marks->>x.student_id::text,'present'),auth.uid()
  from public.lao_attendance_roster(p_school_id) x
  where x.grade_level=p_grade_level and x.classroom=p_classroom
  on conflict (school_id,att_date,student_id) do update set grade_level=excluded.grade_level,classroom=excluded.classroom,
    status=excluded.status,recorded_by=excluded.recorded_by,updated_at=now();
  get diagnostics v_count=row_count;
  if v_count=0 then raise exception 'ไม่มีสิทธิ์เช็กชื่อห้องนี้ หรือห้องนี้ไม่มีนักเรียน'; end if;
  return v_count;
end $f$;

create function public.lao_attendance_month(p_school_id uuid, p_month date)
returns jsonb language sql stable security definer set search_path=public as $f$
  select jsonb_build_object('items',coalesce(jsonb_agg(jsonb_build_object(
    'grade_level',x.grade_level,'classroom',x.classroom,'class_no',x.class_no,'student_no',x.student_no,'full_name',x.full_name,
    'days',coalesce((select jsonb_object_agg(extract(day from a.att_date)::int,a.status) from public.lao_attendance_records a
      where a.school_id=p_school_id and a.student_id=x.student_id
        and a.att_date>=date_trunc('month',p_month)::date and a.att_date<(date_trunc('month',p_month)+interval '1 month')::date),'{}'::jsonb))
    order by case when x.grade_level like 'อนุบาล%' then 0 when x.grade_level like 'ประถม%' then 1 else 2 end,
      x.grade_level,length(x.classroom),x.classroom,x.class_no nulls last,x.full_name),'[]'::jsonb))
  from public.lao_attendance_roster(p_school_id) x
$f$;

revoke execute on function public.lao_attendance_roster(uuid), public.lao_attendance_overview(uuid,date),
  public.lao_attendance_room(uuid,date,text,text), public.lao_attendance_save(uuid,date,text,text,jsonb),
  public.lao_attendance_month(uuid,date) from public, anon, authenticated;
grant execute on function public.lao_attendance_overview(uuid,date), public.lao_attendance_room(uuid,date,text,text),
  public.lao_attendance_save(uuid,date,text,text,jsonb), public.lao_attendance_month(uuid,date) to authenticated;
