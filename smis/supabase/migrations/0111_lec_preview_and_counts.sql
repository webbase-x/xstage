-- สรุปผลก่อนนำเข้า LEC (อ่านอย่างเดียว)
create or replace function public.lao_lec_import_preview(p_school_id uuid,p_year_be integer,p_term_no smallint,p_rows jsonb)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $fn$
declare v jsonb;
begin
  if not public.lao_is_local_school_admin(p_school_id) then raise exception 'Access denied'; end if;
  with f as (
    select row_number() over() as i, nullif(btrim(x->>'n'),'') as no, public.lao_normalize_lec_citizen_id(x->>'c') as cid,
      nullif(btrim(x->>'f'),'') as first, nullif(btrim(x->>'l'),'') as last, nullif(btrim(x->>'g'),'') as grade, nullif(btrim(x->>'r'),'') as room
    from jsonb_array_elements(p_rows) x
  ),
  s as (
    select st.id, st.citizen_id, st.first_name_th as first, st.last_name_th as last, sr.student_no as no, sr.lec_presence_status as presence,
      e.grade_level as grade, e.classroom as room, e.year_be
    from public.lao_student_school_records sr
    join public.lao_students st on st.id=sr.student_id
    left join lateral (select x.grade_level,x.classroom,y.year_be from public.lao_student_term_enrollments x
      join public.lao_academic_years y on y.id=x.academic_year_id join public.lao_terms t on t.id=x.term_id
      where x.school_id=p_school_id and x.student_id=st.id order by y.year_be desc,t.term_no desc limit 1) e on true
    where sr.school_id=p_school_id
  ),
  m as (
    select f.*, coalesce(a.id,b.id) as sid from f
    left join s a on a.citizen_id=f.cid
    left join lateral (select s.id from s where a.id is null and s.first is not distinct from f.first
      and s.last is not distinct from f.last and s.no=f.no limit 1) b on true
  ),
  j as (select m.*, s.first as ofirst, s.last as olast, s.no as ono, s.grade as ograde, s.room as oroom, s.year_be as oyear
    from m left join s on s.id=m.sid),
  items as (
    select 'new' as k, concat_ws(' ',first,last) as name, concat_ws('/',grade,room) as detail from j where sid is null
    union all select 'missing', concat_ws(' ',s.first,s.last), concat_ws('/',s.grade,s.room) from s
      where s.presence='present' and not exists(select 1 from m where m.sid=s.id)
    union all select 'room', concat_ws(' ',first,last), concat_ws('/',ograde,oroom)||' → '||concat_ws('/',grade,room) from j
      where sid is not null and oyear=p_year_be and (grade is distinct from ograde or room is distinct from oroom)
    union all select 'name', concat_ws(' ',first,last), 'เดิม '||concat_ws(' ',ofirst,olast) from j
      where sid is not null and (first is distinct from ofirst or last is distinct from olast)
    union all select 'number', concat_ws(' ',first,last), ono||' → '||no from j
      where sid is not null and no is distinct from ono and ono not like 'รอ%'
    union all select 'duplicate', 'เลข '||no, count(*)||' คน' from f where no is not null group by no having count(*)>1
  )
  select jsonb_build_object(
    'counts',(select coalesce(jsonb_object_agg(k,n),'{}'::jsonb) from (select k,count(*) n from items group by k) c),
    'items',(select coalesce(jsonb_object_agg(k,l),'{}'::jsonb) from (select k,jsonb_agg(jsonb_build_object('name',name,'detail',detail)) l
        from (select *,row_number() over(partition by k order by detail,name) rn from items) z where rn<=30 group by k) l),
    'old_term',exists(select 1 from public.lao_lec_import_batches b where b.school_id=p_school_id and b.status='completed'
        and (b.academic_year_be,b.term_no)>(p_year_be,p_term_no)),
    'same_term',exists(select 1 from public.lao_lec_import_batches b where b.school_id=p_school_id and b.status='completed'
        and b.academic_year_be=p_year_be and b.term_no=p_term_no)
  ) into v;
  return v;
end $fn$;
revoke all on function public.lao_lec_import_preview(uuid,integer,smallint,jsonb) from public,anon;
grant execute on function public.lao_lec_import_preview(uuid,integer,smallint,jsonb) to authenticated;

-- ตัวนับ "ใหม่/อัปเดต" ต้องนับเฉพาะแถวที่บันทึกสำเร็จ
do $m$
declare d text;
begin
  select pg_get_functiondef(oid) into d from pg_proc where pronamespace='public'::regnamespace and proname='lao_import_lec_students';
  if position('นับจากแถวจริง' in d)=0 then
    d:=replace(d,'  update public.lao_lec_import_batches set',
      E'  -- นับจากแถวจริง แถวที่ล้มเหลวต้องไม่ถูกนับ\n  select count(*) filter(where outcome=''new''),count(*) filter(where outcome=''updated'')\n  into v_new_count,v_updated_count from public.lao_lec_import_rows where batch_id=v_batch_id;\n\n  update public.lao_lec_import_batches set');
    if position('นับจากแถวจริง' in d)=0 then raise exception 'patch counts failed'; end if;
    execute d;
  end if;
end $m$;

-- แก้ตัวนับของรอบเก่าที่นับแถวล้มเหลวไว้ด้วย
update public.lao_lec_import_batches b set new_student_count=c.n, updated_student_count=c.u
from (select batch_id,count(*) filter(where outcome='new') n,count(*) filter(where outcome='updated') u
  from public.lao_lec_import_rows group by batch_id) c
where c.batch_id=b.id and (b.new_student_count<>c.n or b.updated_student_count<>c.u);
