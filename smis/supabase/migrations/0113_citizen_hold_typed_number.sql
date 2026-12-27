-- ผู้ดูแลพิมพ์เลขประชาชนที่ถูกต้องเอง
do $mig$
declare d text; a text; b text;
begin
  d:=pg_get_functiondef('public.lao_student_hold_resolve(uuid,uuid,text,text)'::regprocedure);
  a:=$x$elsif p_action='keep_citizen' and h.kind='citizen_changed' then$x$;
  b:=$x$elsif p_action='set_citizen' and h.kind='citizen_changed' then
    v_no:=regexp_replace(coalesce(p_student_no,''),'[\s-]','','g');
    if v_no !~ '^[0-9]{13}$' then raise exception 'เลขประชาชนต้องเป็นตัวเลข 13 หลัก'; end if;
    if (11-(select sum(substr(v_no,i,1)::int*(14-i)) from generate_series(1,12) i)%11)%10 <> right(v_no,1)::int then
      raise exception 'เลขประชาชนไม่ถูกต้อง กรุณาตรวจตัวเลขอีกครั้ง';
    end if;
    if exists(select 1 from public.lao_students where citizen_id=v_no and id<>v_sid) then
      raise exception 'เลขประชาชนนี้เป็นของนักเรียนคนอื่น';
    end if;
    update public.lao_students set citizen_id=v_no where id=v_sid;
    update public.lao_student_holds set status=case when v_no=file_citizen_id then 'resolved' else 'fixed_app' end,
      student_id=v_sid,updated_at=now() where id=h.id;
  $x$||a;
  if strpos(d,a)=0 then raise exception 'ไม่พบข้อความที่จะแก้ใน resolve'; end if;
  execute replace(d,a,b);
end $mig$;
