-- รายการ "เลขประชาชนเปลี่ยน": แสดงเลขเดิม/ใหม่, เลือกใช้เลขเดิมได้, และหายเองเมื่อ LEC กลับมาถูกต้อง
do $mig$
declare d text;
  a text; b text;
begin
  -- 1) ตัวตรวจตอนนำเข้า
  d:=pg_get_functiondef('public.lao_lec_guard_row(uuid,text,text,jsonb,jsonb,integer)'::regprocedure);
  a:='if p_citizen is not null then select id into v_sid from public.lao_students where citizen_id=p_citizen; end if;';
  b:=a||$x$
  if v_sid is not null then
    update public.lao_student_holds set status='resolved',updated_at=now()
    where school_id=p_school and student_id=v_sid and kind='citizen_changed' and status<>'resolved'
      and file_citizen_id is distinct from p_citizen;
  end if;$x$;
  if strpos(d,a)=0 then raise exception 'ไม่พบข้อความที่จะแก้ใน %','guard lookup'; end if;
  d:=replace(d,a,b);
  a:=$x$on conflict(school_id,person_key) do update set kind=excluded.kind,status='open',student_id=excluded.student_id,$x$;
  b:=$x$on conflict(school_id,person_key) do update set kind=excluded.kind,
        status=case when lao_student_holds.status='fixed_app' and lao_student_holds.file_citizen_id=excluded.file_citizen_id then 'fixed_app' else 'open' end,
        student_id=excluded.student_id,$x$;
  if strpos(d,a)=0 then raise exception 'ไม่พบข้อความที่จะแก้ใน %','guard conflict'; end if;
  execute replace(d,a,b);

  -- 2) รายการสำหรับผู้ดูแล
  d:=pg_get_functiondef('public.lao_student_holds_list(uuid)'::regprocedure);
  a:=$x$'student_id',s.id,'student_no',ss.student_no,$x$;
  b:=a||$x$
      'app_citizen_id',case when h.kind='citizen_changed' then s.citizen_id end,
      'file_citizen_id',case when h.kind='citizen_changed' then h.file_citizen_id end,$x$;
  if strpos(d,a)=0 then raise exception 'ไม่พบข้อความที่จะแก้ใน %','holds list'; end if;
  execute replace(d,a,b);

  -- 3) คำสั่งใช้เลขเดิม
  d:=pg_get_functiondef('public.lao_student_hold_resolve(uuid,uuid,text,text)'::regprocedure);
  a:=$x$elsif p_action='confirm_citizen' and h.kind='citizen_changed' then$x$;
  b:=$x$elsif p_action='keep_citizen' and h.kind='citizen_changed' then
    update public.lao_student_holds set status='fixed_app',student_id=v_sid,updated_at=now() where id=h.id;
  $x$||a;
  if strpos(d,a)=0 then raise exception 'ไม่พบข้อความที่จะแก้ใน %','resolve'; end if;
  execute replace(d,a,b);
end $mig$;
