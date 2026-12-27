-- ปฏิทินวันหยุด/เปิดเรียนชดเชย และสรุปเวลาเรียน
create table public.lao_school_calendar(
  school_id uuid not null references public.lao_schools(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('holiday','open')),
  title text not null default '',
  primary key (school_id,day)
);
alter table public.lao_school_calendar enable row level security;
revoke all on public.lao_school_calendar from anon, authenticated;

-- ค่าปกติ: จันทร์–ศุกร์เป็นวันเรียน ปฏิทินของโรงเรียนใช้แทนค่าปกติได้
create function public.lao_is_school_day(p_school_id uuid, p_date date)
returns boolean language sql stable security definer set search_path=public as $f$
  select coalesce((select kind='open' from public.lao_school_calendar where school_id=p_school_id and day=p_date),
    extract(isodow from p_date)<6)
$f$;

create or replace function public.lao_attendance_can_edit(p_school_id uuid, p_date date, p_grade_level text, p_classroom text, p_scope text, p_admin boolean)
returns boolean language sql stable security definer set search_path=public as $f$
  select p_date<=(now() at time zone 'Asia/Bangkok')::date and public.lao_is_school_day(p_school_id,p_date) and (
    p_admin or p_scope='own' or (p_scope='grade' and p_date=(now() at time zone 'Asia/Bangkok')::date)
    or public.lao_attendance_delegated(p_school_id,p_grade_level,p_classroom,p_date))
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
      coalesce(jsonb_agg(jsonb_build_object('class_no',class_no,'full_name',full_name,'status',status) order by class_no)
        filter (where status<>'present'),'[]'::jsonb) not_present,
      public.lao_attendance_recorder(p_school_id,p_date,grade_level,classroom) recorded_by
    from r group by grade_level,classroom,scope,is_admin
  )
  select jsonb_build_object('is_admin',public.lao_is_local_school_admin(p_school_id),
    'school_day',public.lao_is_school_day(p_school_id,p_date),
    'holiday',(select title from public.lao_school_calendar where school_id=p_school_id and day=p_date and kind='holiday'),
    'rooms',coalesce(jsonb_agg(to_jsonb(rooms) order by
    case when grade_level like 'อนุบาล%' then 0 when grade_level like 'ประถม%' then 1 else 2 end,
    grade_level,length(classroom),classroom),'[]'::jsonb)) from rooms
$f$;

create or replace function public.lao_attendance_room(p_school_id uuid, p_date date, p_grade_level text, p_classroom text)
returns jsonb language sql stable security definer set search_path=public as $f$
  with r as (
    select x.* from public.lao_attendance_roster(p_school_id) x
    where x.grade_level=p_grade_level and x.classroom=p_classroom and (x.is_admin or x.scope<>'other')
  )
  select jsonb_build_object(
    'can_edit',coalesce((select public.lao_attendance_can_edit(p_school_id,p_date,p_grade_level,p_classroom,scope,is_admin) from r limit 1),false),
    'school_day',public.lao_is_school_day(p_school_id,p_date),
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
  if not public.lao_is_school_day(p_school_id,p_date) then raise exception 'วันหยุด ไม่ต้องเช็กชื่อ (ผู้ดูแลเปิดเป็นวันเรียนได้)'; end if;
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

create or replace function public.lao_attendance_month(p_school_id uuid, p_month date)
returns jsonb language sql stable security definer set search_path=public as $f$
  select jsonb_build_object('items',coalesce(jsonb_agg(jsonb_build_object(
    'grade_level',x.grade_level,'classroom',x.classroom,'class_no',x.class_no,'student_no',x.student_no,'full_name',x.full_name,
    'days',coalesce((select jsonb_object_agg(extract(day from a.att_date)::int,a.status) from public.lao_attendance_records a
      where a.school_id=p_school_id and a.student_id=x.student_id and public.lao_is_school_day(p_school_id,a.att_date)
        and a.att_date>=date_trunc('month',p_month)::date and a.att_date<(date_trunc('month',p_month)+interval '1 month')::date),'{}'::jsonb))
    order by case when x.grade_level like 'อนุบาล%' then 0 when x.grade_level like 'ประถม%' then 1 else 2 end,
      x.grade_level,length(x.classroom),x.classroom,x.class_no nulls last,x.full_name),'[]'::jsonb))
  from public.lao_attendance_roster(p_school_id) x
$f$;

create function public.lao_calendar_list(p_school_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $f$
begin
  if not public.lao_is_local_school_admin(p_school_id) then raise exception 'เฉพาะผู้ดูแลโรงเรียน'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('day',day,'kind',kind,'title',title) order by day)
    from public.lao_school_calendar where school_id=p_school_id and day>=(now() at time zone 'Asia/Bangkok')::date-400),'[]'::jsonb);
end $f$;

create function public.lao_calendar_set(p_school_id uuid, p_from date, p_to date, p_kind text, p_title text)
returns integer language plpgsql security definer set search_path=public as $f$
declare v_count integer;
begin
  if not public.lao_is_local_school_admin(p_school_id) then raise exception 'เฉพาะผู้ดูแลโรงเรียน'; end if;
  if p_from is null or p_to is null or p_to<p_from or p_to-p_from>62 then raise exception 'ช่วงวันที่ไม่ถูกต้อง (ครั้งละไม่เกิน 2 เดือน)'; end if;
  if p_kind not in ('holiday','open') then raise exception 'ประเภทไม่ถูกต้อง'; end if;
  insert into public.lao_school_calendar(school_id,day,kind,title)
  select p_school_id,d::date,p_kind,left(btrim(coalesce(p_title,'')),120) from generate_series(p_from,p_to,interval '1 day') d
  on conflict (school_id,day) do update set kind=excluded.kind,title=excluded.title;
  get diagnostics v_count=row_count;
  return v_count;
end $f$;

create function public.lao_calendar_clear(p_school_id uuid, p_day date)
returns void language plpgsql security definer set search_path=public as $f$
begin
  if not public.lao_is_local_school_admin(p_school_id) then raise exception 'เฉพาะผู้ดูแลโรงเรียน'; end if;
  delete from public.lao_school_calendar where school_id=p_school_id and day=p_day;
end $f$;

-- สรุปรายคน: นับเฉพาะวันเรียน มาสายนับเป็นมา
create function public.lao_attendance_summary(p_school_id uuid, p_from date, p_to date)
returns jsonb language sql stable security definer set search_path=public as $f$
  with term as (
    select t.starts_on,t.ends_on from public.lao_terms t join public.lao_academic_years y on y.id=t.academic_year_id
    where y.school_id=p_school_id and (now() at time zone 'Asia/Bangkok')::date>=t.starts_on order by t.starts_on desc limit 1
  ), period as (
    select coalesce(p_from,(select starts_on from term),date_trunc('year',now())::date) d1,
      least(coalesce(p_to,(select ends_on from term),(now() at time zone 'Asia/Bangkok')::date),(now() at time zone 'Asia/Bangkok')::date) d2
  ), days as (
    select g::date d from period,generate_series(period.d1,period.d2,interval '1 day') g where public.lao_is_school_day(p_school_id,g::date)
  ), r as (
    select * from public.lao_attendance_roster(p_school_id)
  ), tally as (
    select a.student_id,count(*) recorded,count(*) filter (where a.status='absent') absent,count(*) filter (where a.status='leave') on_leave,
      count(*) filter (where a.status='sick') sick,count(*) filter (where a.status='late') late
    from public.lao_attendance_records a join days on days.d=a.att_date where a.school_id=p_school_id group by a.student_id
  )
  select jsonb_build_object('term_start',(select starts_on from term),'term_end',(select ends_on from term),
    'from',(select d1 from period),'to',(select d2 from period),'school_days',(select count(*) from days),
    'items',coalesce((select jsonb_agg(jsonb_build_object('grade_level',r.grade_level,'classroom',r.classroom,'scope',r.scope,
        'class_no',r.class_no,'student_no',r.student_no,'full_name',r.full_name,'recorded',coalesce(t.recorded,0),
        'absent',coalesce(t.absent,0),'on_leave',coalesce(t.on_leave,0),'sick',coalesce(t.sick,0),'late',coalesce(t.late,0))
      order by case when r.grade_level like 'อนุบาล%' then 0 when r.grade_level like 'ประถม%' then 1 else 2 end,
        r.grade_level,length(r.classroom),r.classroom,r.class_no nulls last,r.full_name)
      from r left join tally t on t.student_id=r.student_id),'[]'::jsonb))
$f$;

revoke execute on function public.lao_is_school_day(uuid,date) from public, anon, authenticated;
revoke execute on function public.lao_calendar_list(uuid), public.lao_calendar_set(uuid,date,date,text,text),
  public.lao_calendar_clear(uuid,date), public.lao_attendance_summary(uuid,date,date) from public, anon;
grant execute on function public.lao_calendar_list(uuid), public.lao_calendar_set(uuid,date,date,text,text),
  public.lao_calendar_clear(uuid,date), public.lao_attendance_summary(uuid,date,date) to authenticated;
