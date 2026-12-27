-- ตารางโครงสร้างรายปีแบบสั้น (หน่วย ตัวชี้วัด ชั่วโมง คะแนน): ไม่บังคับคำอธิบายรายวิชาและคำอธิบายตัวชี้วัด
do $do$
declare d text:=pg_get_functiondef('public.lao_course_curriculum_validation(uuid)'::regprocedure);
  a text:=$q$if btrim(coalesce(v_cur.course_description,''))='' then$q$;
  b text:=$q$or btrim(coalesce(o->>'description',''))=''$q$;
begin
  if position(a in d)=0 or position(b in d)=0 then raise exception 'validation function changed'; end if;
  execute replace(replace(d,a,'if false then'),b,'');
end $do$;
