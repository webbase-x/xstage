-- กันปัญหาการนำเข้ารอบถัดไป
-- ๑) นำเข้าภาคเรียนเก่าย้อนหลัง ต้องไม่เขียนทับข้อมูลล่าสุด
-- ๒) นักเรียนคนเดียวกันซ้ำสองแถว บอกเหตุเป็นภาษาไทย
-- ๓) กดนำเข้าพร้อมกันสองเครื่อง ให้เข้าคิวกัน
do $m$
declare d text;
  procedure_name constant text := 'lao_import_lec_students';
  function_oid oid;
begin
  select oid into function_oid from pg_proc where pronamespace='public'::regnamespace and proname=procedure_name;
  d:=pg_get_functiondef(function_oid);
  if position('v_old_term' in d)>0 then return; end if;

  d:=replace(d,E'  v_dup_numbers jsonb;\n',E'  v_dup_numbers jsonb;\n  v_old_term boolean:=false; v_first_row integer;\n');

  d:=replace(d,'if p_file_sha256 is not null and exists(',
    E'perform pg_advisory_xact_lock(hashtext(''lec_import''),hashtext(p_school_id::text));\n  if p_file_sha256 is not null and exists(');
  d:=replace(d,'This exact LEC file has already been imported','ไฟล์นี้นำเข้าสำเร็จแล้ว ไม่ต้องส่งซ้ำ');

  d:=replace(d,'  insert into public.lao_academic_years(school_id,year_be,is_current)',
    E'  v_old_term:=exists(select 1 from public.lao_lec_import_batches b\n    where b.school_id=p_school_id and b.status=''completed''\n      and (b.academic_year_be,b.term_no)>(p_academic_year_be,p_term_no));\n\n  insert into public.lao_academic_years(school_id,year_be,is_current)');

  -- ภาคเรียนเก่า: คนที่มีอยู่แล้วไม่ต้องตรวจเลขซ้ำ เพราะจะไม่แก้ข้อมูลหลัก
  d:=replace(d,E'      select g.o_student_no,g.o_citizen into v_student_no,v_citizen\n      from public.lao_lec_guard_row(p_school_id,v_student_no,v_citizen,c,v_dup_numbers,v_row_no) g;',
    E'      if not (v_old_term and exists(select 1 from public.lao_students where citizen_id=v_citizen)) then\n        select g.o_student_no,g.o_citizen into v_student_no,v_citizen\n        from public.lao_lec_guard_row(p_school_id,v_student_no,v_citizen,c,v_dup_numbers,v_row_no) g;\n      end if;');

  d:=replace(d,E'      if v_student_id is null then\n        insert into public.lao_students(',
    E'      select r.source_row_no into v_first_row from public.lao_lec_import_rows r\n      where r.batch_id=v_batch_id and r.student_id=v_student_id limit 1;\n      if found then raise exception ''นักเรียนคนนี้ซ้ำกับแถว % ในไฟล์'',v_first_row; end if;\n\n      if v_student_id is null then\n        insert into public.lao_students(');

  d:=replace(d,E'      else\n        update public.lao_students s set',E'      elsif not v_old_term then\n        update public.lao_students s set');
  d:=replace(d,E'          nullif(btrim(c->>''student_condition''),''''),''present'',v_batch_id',
    E'          nullif(btrim(c->>''student_condition''),''''),case when v_old_term then ''not_in_latest_lec'' else ''present'' end,v_batch_id');
  d:=replace(d,E'      else\n        update public.lao_student_school_records set',E'      elsif not v_old_term then\n        update public.lao_student_school_records set');

  d:=replace(d,E'  where ss.school_id=p_school_id\n    and not exists(',E'  where ss.school_id=p_school_id and not v_old_term\n    and not exists(');
  d:=replace(d,E'  where s.id=p_school_id;\n\n  insert into public.lao_lec_school_snapshots',E'  where s.id=p_school_id and not v_old_term;\n\n  insert into public.lao_lec_school_snapshots');

  if (length(d)-length(replace(d,'v_old_term','')))/length('v_old_term')<>8
     or position('pg_advisory_xact_lock' in d)=0 or position('v_first_row; end if' in d)=0 then
    raise exception 'patch import failed: %',(length(d)-length(replace(d,'v_old_term','')))/length('v_old_term');
  end if;
  execute d;
end $m$;
