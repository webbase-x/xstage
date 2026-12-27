-- ครูทุกคนดูสรุปและรายชื่อไม่มาได้ทุกห้อง และดาวน์โหลดได้ทุกห้อง (สิทธิ์แก้ไขคงเดิม)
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
    'rooms',coalesce(jsonb_agg(to_jsonb(rooms) order by
    case when grade_level like 'อนุบาล%' then 0 when grade_level like 'ประถม%' then 1 else 2 end,
    grade_level,length(classroom),classroom),'[]'::jsonb)) from rooms
$f$;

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
$f$;

