-- หน้าตรวจคำขอ: เลือกบุคลากรจากทะเบียนที่ยังไม่มีบัญชีได้ แม้ชื่อหรืออีเมลไม่ตรง
do $mig$
declare d text; a text; b text;
begin
  d:=pg_get_functiondef('public.lao_personnel_join_requests(uuid,text)'::regprocedure);
  a:=$x$'items',coalesce(jsonb_agg(item order by (item->>'submitted_at')::timestamptz desc),'[]'::jsonb)$x$;
  b:=a||$x$,
    'registry',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',p.id,'prefix',p.prefix,'first_name_th',p.first_name_th,'last_name_th',p.last_name_th,
        'position_title',p.position_title,'academic_standing',p.academic_standing,
        'rooms',(select string_agg(distinct c.grade_label||'/'||c.section_label,', ')
          from public.lao_homeroom_assignments h join public.lao_class_sections c on c.id=h.class_section_id
          join public.lao_academic_years y on y.id=h.academic_year_id
          where h.personnel_id=p.id and h.is_active and y.is_current)
      ) order by p.first_name_th,p.last_name_th)
      from public.lao_personnel p
      where p.school_id=p_school_id and p.employment_status='active'
        and not exists(select 1 from public.lao_personnel_accounts pa where pa.personnel_id=p.id)
    ),'[]'::jsonb)$x$;
  if strpos(d,a)=0 then raise exception 'ไม่พบข้อความที่จะแก้'; end if;
  execute replace(d,a,b);
end $mig$;
