-- เลขที่ประจำห้องแบบคงที่ต่อปีการศึกษา
-- กำหนดครั้งแรกชายก่อนหญิง ตามเลขประจำตัว คนที่เข้าใหม่ต่อท้าย เปลี่ยนชื่อไม่กระทบ
-- คนที่ย้ายออกยังอยู่ในรายชื่อของภาคเรียนถัดไป

create table if not exists public.lao_class_numbers (
  school_id uuid not null references public.lao_schools(id) on delete cascade,
  academic_year_id uuid not null references public.lao_academic_years(id) on delete cascade,
  grade_level text not null,
  classroom text not null,
  student_id uuid not null references public.lao_students(id) on delete cascade,
  class_no integer not null check (class_no > 0),
  created_at timestamptz not null default now(),
  primary key (school_id,academic_year_id,grade_level,classroom,student_id),
  unique (school_id,academic_year_id,grade_level,classroom,class_no)
);
alter table public.lao_class_numbers enable row level security;
revoke all on public.lao_class_numbers from anon,authenticated;

create index if not exists lao_student_term_enrollments_room_idx
  on public.lao_student_term_enrollments(school_id,academic_year_id,grade_level,classroom);

create or replace function public.lao_assign_class_numbers(p_school uuid,p_year uuid,p_grade text,p_room text)
returns void language plpgsql security definer set search_path to 'public' as $fn$
begin
  perform pg_advisory_xact_lock(hashtext(concat_ws('|',p_school,p_year,p_grade,p_room)));
  insert into public.lao_class_numbers(school_id,academic_year_id,grade_level,classroom,student_id,class_no)
  select p_school,p_year,p_grade,p_room,x.student_id,
    coalesce((select max(n.class_no) from public.lao_class_numbers n
      where n.school_id=p_school and n.academic_year_id=p_year and n.grade_level=p_grade and n.classroom=p_room),0)
    + row_number() over (order by x.first_term,x.gender_order,x.no_number nulls last,x.student_no,x.first_name_th,x.last_name_th)
  from (
    select distinct on (e.student_id)
      e.student_id,t.term_no as first_term,sr.student_no,st.first_name_th,st.last_name_th,
      case when sr.student_no ~ '^\d+$' then sr.student_no::bigint end as no_number,
      case coalesce(nullif(lr.canonical_data->>'gender',''),nullif(lr.raw_data->>'LEC คอลัมน์ 7',''),
             case when st.prefix in ('นาย') or coalesce(st.prefix,'') like '%ชาย%' then 'ชาย'
                  when st.prefix in ('นางสาว','นาง') or coalesce(st.prefix,'') like '%หญิง%' then 'หญิง' end)
        when 'ชาย' then 0 when 'หญิง' then 1 else 2 end as gender_order
    from public.lao_student_term_enrollments e
    join public.lao_terms t on t.id=e.term_id
    join public.lao_students st on st.id=e.student_id
    left join public.lao_student_school_records sr on sr.student_id=e.student_id and sr.school_id=e.school_id
    left join public.lao_lec_import_rows lr on lr.batch_id=e.source_batch_id and lr.source_row_no=e.source_row_no
    where e.school_id=p_school and e.academic_year_id=p_year and e.grade_level=p_grade and e.classroom=p_room
      and not exists (select 1 from public.lao_class_numbers n
        where n.school_id=p_school and n.academic_year_id=p_year and n.grade_level=p_grade
          and n.classroom=p_room and n.student_id=e.student_id)
    order by e.student_id,t.term_no
  ) x;
end $fn$;
revoke all on function public.lao_assign_class_numbers(uuid,uuid,text,text) from public,anon,authenticated;

-- ทำงานตอนจบ transaction การนำเข้า จึงเรียงทั้งห้องได้ครบในครั้งเดียว
create or replace function public.lao_class_numbers_sync()
returns trigger language plpgsql security definer set search_path to 'public' as $fn$
begin
  if tg_op='DELETE' then
    delete from public.lao_class_numbers n
    where n.school_id=old.school_id and n.academic_year_id=old.academic_year_id
      and n.grade_level=old.grade_level and n.classroom=old.classroom and n.student_id=old.student_id
      and not exists (select 1 from public.lao_student_term_enrollments e
        where e.school_id=old.school_id and e.academic_year_id=old.academic_year_id and e.student_id=old.student_id
          and e.grade_level=old.grade_level and e.classroom=old.classroom);
  elsif coalesce(new.grade_level,'')<>'' and coalesce(new.classroom,'')<>'' then
    perform public.lao_assign_class_numbers(new.school_id,new.academic_year_id,new.grade_level,new.classroom);
  end if;
  return null;
end $fn$;
revoke all on function public.lao_class_numbers_sync() from public,anon,authenticated;

drop trigger if exists lao_class_numbers_assign on public.lao_student_term_enrollments;
create constraint trigger lao_class_numbers_assign
  after insert or update of grade_level,classroom on public.lao_student_term_enrollments
  deferrable initially deferred for each row execute function public.lao_class_numbers_sync();
drop trigger if exists lao_class_numbers_cleanup on public.lao_student_term_enrollments;
create constraint trigger lao_class_numbers_cleanup
  after delete on public.lao_student_term_enrollments
  deferrable initially deferred for each row execute function public.lao_class_numbers_sync();

select public.lao_assign_class_numbers(school_id,academic_year_id,grade_level,classroom)
from (select distinct school_id,academic_year_id,grade_level,classroom from public.lao_student_term_enrollments
      where coalesce(grade_level,'')<>'' and coalesce(classroom,'')<>'') r;

-- แก้ฟังก์ชันอ่านข้อมูลที่มีอยู่ ให้แสดงเลขที่และคงรายชื่อคนย้ายออก
do $do$
declare d text;
begin
  -- รายชื่อนักเรียน
  d := pg_get_functiondef('public.lao_student_directory(uuid,text,integer,smallint,text,text,text,integer,integer)'::regprocedure);
  if position('with roster as' in d)=0 then
    d := regexp_replace(d,'with period_rows as \(',$q$with roster as (
    select e.student_id,e.school_id,e.academic_year_id,e.grade_level,e.classroom,e.lec_presence_status,e.source_batch_id,e.source_row_no
    from public.lao_student_term_enrollments e
    join public.lao_academic_years ay on ay.id=e.academic_year_id
    join public.lao_terms t on t.id=e.term_id
    where e.school_id=p_school_id and ay.year_be=v_year and t.term_no=v_term
    union all
    select x.student_id,x.school_id,x.academic_year_id,x.grade_level,x.classroom,'not_in_latest_lec',x.source_batch_id,x.source_row_no
    from (
      select distinct on (e.student_id) e.*
      from public.lao_student_term_enrollments e
      join public.lao_academic_years ay on ay.id=e.academic_year_id
      join public.lao_terms t on t.id=e.term_id
      where e.school_id=p_school_id and ay.year_be=v_year and t.term_no<v_term
      order by e.student_id,t.term_no desc
    ) x
    where exists (select 1 from public.lao_student_term_enrollments c join public.lao_terms ct on ct.id=c.term_id
        where c.school_id=p_school_id and c.academic_year_id=x.academic_year_id and ct.term_no=v_term)
      and not exists (select 1 from public.lao_student_term_enrollments c join public.lao_terms ct on ct.id=c.term_id
        where c.school_id=p_school_id and c.academic_year_id=x.academic_year_id and ct.term_no=v_term and c.student_id=x.student_id)
  ),
  period_rows as ($q$);
    d := regexp_replace(d,'from public\.lao_student_term_enrollments e(\s+join public\.lao_students st)','from roster e\1');
    d := regexp_replace(d,'\s+join public\.lao_terms t on t\.id=e\.term_id(\s+left join public\.lao_lec_import_rows)','\1');
    d := regexp_replace(d,'where e\.school_id=p_school_id\s+and ay\.year_be=v_year\s+and t\.term_no=v_term(\s+\),\s+filtered)','where true\1');
    d := replace(d,'sr.lec_student_condition',$q$sr.lec_student_condition,
      (select n.class_no from public.lao_class_numbers n where n.school_id=e.school_id and n.academic_year_id=e.academic_year_id
        and n.grade_level=e.grade_level and n.classroom=e.classroom and n.student_id=e.student_id) as class_no$q$);
    d := regexp_replace(d,'(\s)gender_order,(\s+)student_no_number nulls last','\1class_no nulls last,gender_order,\2student_no_number nulls last');
    d := replace(d,'p.gender_order,p.student_no_number','p.class_no nulls last,p.gender_order,p.student_no_number');
    if position('from roster e' in d)=0 or position('where true' in d)=0 or position('as class_no' in d)=0
       or position('p.class_no' in d)=0 or d !~ 'class_no nulls last,gender_order,' then
      raise exception 'patch directory failed';
    end if;
    execute d;
  end if;

  -- แบบบันทึกคะแนน: เรียงตามเลขที่ และส่งรายชื่อคนย้ายออกแยกไว้ ไม่นับในการตรวจคะแนน
  select pg_get_functiondef(oid) into d from pg_proc where pronamespace='public'::regnamespace and proname='lao_assessment_page';
  if position('moved_students' in d)=0 then
    d := replace(d,$q$'student_no',sr.student_no,$q$,$q$'student_no',sr.student_no,
        'class_no',(select n.class_no from public.lao_class_numbers n where n.school_id=e.school_id and n.academic_year_id=e.academic_year_id
          and n.grade_level=e.grade_level and n.classroom=e.classroom and n.student_id=e.student_id),$q$);
    d := regexp_replace(d,'order by(\s+case when sr\.student_no ~)',$q$order by
        (select n.class_no from public.lao_class_numbers n where n.school_id=e.school_id and n.academic_year_id=e.academic_year_id
          and n.grade_level=e.grade_level and n.classroom=e.classroom and n.student_id=e.student_id) nulls last,\1$q$);
    d := replace(d,$q$'components',v_components,$q$,$q$'components',v_components,
      'moved_students',(
        select coalesce(jsonb_agg(jsonb_build_object('student_id',n.student_id,'class_no',n.class_no,
          'full_name',concat_ws('',ms.prefix,ms.first_name_th,' ',ms.last_name_th)) order by n.class_no),'[]'::jsonb)
        from public.lao_class_numbers n
        join public.lao_students ms on ms.id=n.student_id
        where n.school_id=b.school_id and n.academic_year_id=b.academic_year_id
          and n.grade_level=cs.grade_label and n.classroom=cs.section_label
          and not exists (select 1 from public.lao_student_term_enrollments c
            where c.school_id=b.school_id and c.term_id=b.term_id and c.student_id=n.student_id and c.lec_presence_status='present')
          and exists (select 1 from public.lao_student_term_enrollments c join public.lao_terms ct on ct.id=c.term_id
            join public.lao_terms bt on bt.id=b.term_id
            where c.school_id=b.school_id and c.academic_year_id=b.academic_year_id and c.student_id=n.student_id and ct.term_no<=bt.term_no)
      ),$q$);
    if position('moved_students' in d)=0 or position('''class_no''' in d)=0 then raise exception 'patch assessment failed'; end if;
    execute d;
  end if;

  -- หน้าข้อมูลนักเรียน
  select pg_get_functiondef(oid) into d from pg_proc where pronamespace='public'::regnamespace and proname='lao_student_detail';
  if position('''class_no''' in d)=0 then
    d := regexp_replace(d,$q$('classroom',e\.classroom,)$q$,$q$\1
          'class_no',(select n.class_no from public.lao_class_numbers n where n.school_id=e.school_id and n.academic_year_id=e.academic_year_id
            and n.grade_level=e.grade_level and n.classroom=e.classroom and n.student_id=e.student_id),$q$);
    if position('''class_no''' in d)=0 then raise exception 'patch detail failed'; end if;
    execute d;
  end if;
end $do$;
