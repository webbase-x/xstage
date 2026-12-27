create or replace function public.lao_lec_guard_row(p_school uuid,p_no text,p_citizen text,p_c jsonb,p_rows jsonb,p_row_no integer,
  out o_student_no text,out o_citizen text)
language plpgsql security definer set search_path to 'public' as $fn$
declare
  v_first text:=nullif(btrim(p_c->>'first_name_th'),'');
  v_last text:=nullif(btrim(p_c->>'last_name_th'),'');
  v_birth date:=public.lao_parse_lec_date(p_c->>'birth_date');
  v_key text; v_sid uuid; v_cur text; v_owner record; v_hold record; v_dup boolean; v_temp text;
begin
  o_student_no:=p_no; o_citizen:=p_citizen;
  if p_no is null or (v_first is null and v_last is null) then return; end if;
  v_key:=coalesce(p_citizen,'n:'||md5(concat_ws('|',v_first,v_last,v_birth::text)));
  if p_citizen is not null then select id into v_sid from public.lao_students where citizen_id=p_citizen; end if;

  select ss.student_id,s.citizen_id,
    (s.first_name_th is not distinct from v_first and s.last_name_th is not distinct from v_last
      and s.birth_date is not distinct from v_birth) as exact,
    (s.birth_date is not null and s.birth_date=v_birth
      and (s.first_name_th is not distinct from v_first or s.last_name_th is not distinct from v_last)) as close
  into v_owner
  from public.lao_student_school_records ss join public.lao_students s on s.id=ss.student_id
  where ss.school_id=p_school and ss.student_no=p_no;

  if v_sid is null and p_citizen is null then
    -- ไม่มีเลขประชาชน: จับคู่ด้วยชื่อและวันเกิดเท่านั้น
    select (array_agg(s.id))[1] into v_sid
    from public.lao_students s join public.lao_student_school_records ss on ss.student_id=s.id
    where ss.school_id=p_school and s.first_name_th is not distinct from v_first
      and s.last_name_th is not distinct from v_last and s.birth_date is not distinct from v_birth
    having count(*)=1;
    if v_sid is null and (v_owner.exact or v_owner.close) then v_sid:=v_owner.student_id; end if;
  elsif v_sid is null and v_owner.student_id is not null then
    if v_owner.citizen_id is null and (v_owner.exact or v_owner.close) then
      v_sid:=v_owner.student_id;
    elsif v_owner.exact then
      -- เลขประชาชนใน LEC เปลี่ยน แต่ชื่อและวันเกิดตรง: ไม่เขียนทับจนกว่าจะยืนยัน
      insert into public.lao_student_holds(school_id,person_key,student_id,kind,file_student_no,file_citizen_id,row_no)
      values(p_school,v_key,v_owner.student_id,'citizen_changed',p_no,p_citizen,p_row_no)
      on conflict(school_id,person_key) do update set kind=excluded.kind,status='open',student_id=excluded.student_id,
        file_student_no=excluded.file_student_no,file_citizen_id=excluded.file_citizen_id,row_no=excluded.row_no,updated_at=now();
      o_citizen:=null; return;
    end if;
  end if;

  if v_sid is not null then
    select student_no into v_cur from public.lao_student_school_records where school_id=p_school and student_id=v_sid;
  end if;
  select * into v_hold from public.lao_student_holds where school_id=p_school and person_key=v_key;

  select exists(select 1 from jsonb_array_elements(p_rows) r
    where nullif(btrim(r.value->'canonical'->>'student_no'),'')=p_no
      and coalesce((r.value->>'source_row_no')::integer,0)<>p_row_no
      and (p_citizen is null or public.lao_normalize_lec_citizen_id(r.value->'canonical'->>'citizen_id') is distinct from p_citizen)) into v_dup;

  if v_cur is not null then
    if p_no=v_cur then
      update public.lao_student_holds set status='resolved',updated_at=now()
      where school_id=p_school and person_key=v_key and kind<>'citizen_changed' and status<>'resolved';
      return;
    end if;
    o_student_no:=v_cur;
    if v_hold.status='fixed_app' and v_hold.file_student_no=p_no then return; end if;
    if v_owner.student_id is not null and v_owner.student_id<>v_sid then
      insert into public.lao_student_holds(school_id,person_key,student_id,kind,file_student_no,row_no)
      values(p_school,v_key,v_sid,'duplicate_no',p_no,p_row_no)
      on conflict(school_id,person_key) do update set kind='duplicate_no',student_id=excluded.student_id,
        status=case when lao_student_holds.status='fixed_app' then 'fixed_app' else 'open' end,
        file_student_no=excluded.file_student_no,row_no=excluded.row_no,updated_at=now();
      return;
    end if;
    -- เลขในไฟล์ว่างอยู่: ถ้าเคยแก้ในแอปให้ผู้ใช้เลือกเอง
    if v_hold.status='fixed_app' or (v_hold.status='open' and v_hold.kind='mismatch') then
      update public.lao_student_holds set kind='mismatch',status='open',student_id=v_sid,file_student_no=p_no,row_no=p_row_no,updated_at=now()
      where school_id=p_school and person_key=v_key;
      return;
    end if;
    -- ยังถือเลขชั่วคราวและไฟล์ยังซ้ำอยู่: กักต่อ ไม่ให้คนแรกในไฟล์ได้เลขไปเอง
    if v_cur like 'รอ%' and v_owner.student_id is null and v_dup then
      update public.lao_student_holds set row_no=p_row_no,updated_at=now() where school_id=p_school and person_key=v_key;
      return;
    end if;
    update public.lao_student_holds set status='resolved',updated_at=now() where school_id=p_school and person_key=v_key and status<>'resolved';
    o_student_no:=p_no; return;
  end if;


  if (v_owner.student_id is not null and v_owner.student_id is distinct from v_sid) or (v_owner.student_id is null and v_dup) then
    v_temp:='รอ'||p_no||'-'||p_row_no;
    while exists(select 1 from public.lao_student_school_records where school_id=p_school and student_no=v_temp) loop
      v_temp:=v_temp||'x';
    end loop;
    insert into public.lao_student_holds(school_id,person_key,student_id,kind,file_student_no,temp_student_no,row_no)
    values(p_school,v_key,v_sid,'duplicate_no',p_no,v_temp,p_row_no)
    on conflict(school_id,person_key) do update set kind='duplicate_no',status='open',student_id=excluded.student_id,
      file_student_no=excluded.file_student_no,temp_student_no=excluded.temp_student_no,row_no=excluded.row_no,updated_at=now();
    o_student_no:=v_temp;
  end if;
end $fn$;

-- แก้ข้อมูลครั้งเดียว: แถวที่เคยนำเข้าไม่สำเร็จเพราะเลขซ้ำในไฟล์เดียวกัน
-- เติมเด็กเข้าภาคเรียนนั้น และกักทั้งสองคนไว้รอแก้เลข
do $do$
declare r record; o record; c jsonb; f jsonb; v_sid uuid; v_cit text; v_no text; v_rel text; v_addr text;
begin
  for r in select i.*, b.school_id, b.academic_year_id, b.term_id from public.lao_lec_import_rows i
    join public.lao_lec_import_batches b on b.id=i.batch_id
    where i.outcome='error' and b.status='completed' loop
    c:=r.canonical_data; v_no:=nullif(btrim(c->>'student_no'),'');
    v_cit:=public.lao_normalize_lec_citizen_id(c->>'citizen_id');
    select i.student_id,i.source_row_no,s.citizen_id into o from public.lao_lec_import_rows i
      join public.lao_students s on s.id=i.student_id
      where i.batch_id=r.batch_id and i.outcome in ('new','updated') and btrim(i.canonical_data->>'student_no')=v_no limit 1;
    if not found or v_cit is null or o.citizen_id is null or o.citizen_id=v_cit
       or exists(select 1 from public.lao_students where citizen_id=v_cit) then continue; end if;

    insert into public.lao_students(citizen_id,prefix,first_name_th,last_name_th,birth_date,race,nationality,religion,
      lec_first_seen_at,lec_last_seen_at,lec_last_batch_id)
    values(v_cit,nullif(btrim(c->>'prefix'),''),nullif(btrim(c->>'first_name_th'),''),nullif(btrim(c->>'last_name_th'),''),
      public.lao_parse_lec_date(c->>'birth_date'),nullif(btrim(c->>'race'),''),nullif(btrim(c->>'nationality'),''),
      nullif(btrim(c->>'religion'),''),r.created_at,r.created_at,r.batch_id) returning id into v_sid;
    insert into public.lao_student_school_records(student_id,school_id,student_no,admission_date,lec_student_condition,
      lec_presence_status,first_seen_batch_id,last_seen_batch_id,first_seen_at,last_seen_at)
    values(v_sid,r.school_id,'รอ'||v_no||'-'||r.source_row_no,public.lao_parse_lec_date(c->>'admission_date'),
      nullif(btrim(c->>'student_condition'),''),'present',r.batch_id,r.batch_id,r.created_at,r.created_at);
    insert into public.lao_student_term_enrollments(student_id,school_id,academic_year_id,term_id,grade_level,classroom,
      lec_presence_status,source_batch_id,source_row_no)
    values(v_sid,r.school_id,r.academic_year_id,r.term_id,nullif(btrim(c->>'grade_level'),''),nullif(btrim(c->>'classroom'),''),
      'present',r.batch_id,r.source_row_no);

    foreach v_rel in array array['father','mother','guardian'] loop
      f:=c->v_rel;
      if f is not null and jsonb_typeof(f)='object' and f<>'{}'::jsonb then
        insert into public.lao_student_family_snapshots(student_id,school_id,batch_id,source_row_no,relation_type,prefix,
          first_name,last_name,religion,occupation,monthly_income,phone,relationship_text)
        values(v_sid,r.school_id,r.batch_id,r.source_row_no,v_rel,nullif(btrim(f->>'prefix'),''),
          nullif(btrim(f->>'first_name'),''),nullif(btrim(f->>'last_name'),''),nullif(btrim(f->>'religion'),''),
          nullif(btrim(f->>'occupation'),''),public.lao_lec_numeric(f->>'monthly_income'),nullif(btrim(f->>'phone'),''),
          case when v_rel='guardian' then nullif(btrim(f->>'relationship'),'') end);
      end if;
    end loop;
    foreach v_addr in array array['registered','current'] loop
      f:=c->(v_addr||'_address');
      if f is not null and jsonb_typeof(f)='object' and f<>'{}'::jsonb then
        insert into public.lao_student_address_snapshots(student_id,school_id,batch_id,source_row_no,address_type,house_no,moo,
          road,subdistrict,district,province,postal_code)
        values(v_sid,r.school_id,r.batch_id,r.source_row_no,v_addr,nullif(btrim(f->>'house_no'),''),nullif(btrim(f->>'moo'),''),
          nullif(btrim(f->>'road'),''),nullif(btrim(f->>'subdistrict'),''),nullif(btrim(f->>'district'),''),
          nullif(btrim(f->>'province'),''),nullif(btrim(f->>'postal_code'),''));
      end if;
    end loop;
    if c ? 'height_cm' or c ? 'weight_kg' then
      insert into public.lao_student_measurement_snapshots(student_id,school_id,batch_id,source_row_no,height_cm,weight_kg)
      values(v_sid,r.school_id,r.batch_id,r.source_row_no,public.lao_lec_numeric(c->>'height_cm'),public.lao_lec_numeric(c->>'weight_kg'));
    end if;
    if c ? 'tuition_reimbursement' or c ? 'medical_reimbursement' or c ? 'family_status' then
      insert into public.lao_student_benefit_snapshots(student_id,school_id,batch_id,source_row_no,tuition_reimbursement,medical_reimbursement,family_status)
      values(v_sid,r.school_id,r.batch_id,r.source_row_no,nullif(btrim(c->>'tuition_reimbursement'),''),
        nullif(btrim(c->>'medical_reimbursement'),''),nullif(btrim(c->>'family_status'),''));
    end if;

    update public.lao_lec_import_rows set outcome='new',student_id=v_sid,issue_message=null where id=r.id;
    update public.lao_lec_import_batches set imported_row_count=imported_row_count+1,new_student_count=new_student_count+1,
      issue_count=greatest(issue_count-1,0) where id=r.batch_id;

    update public.lao_student_school_records set student_no='รอ'||v_no||'-'||o.source_row_no
      where school_id=r.school_id and student_id=o.student_id and student_no=v_no;
    insert into public.lao_student_holds(school_id,person_key,student_id,kind,file_student_no,temp_student_no,row_no)
    values(r.school_id,v_cit,v_sid,'duplicate_no',v_no,'รอ'||v_no||'-'||r.source_row_no,r.source_row_no),
          (r.school_id,o.citizen_id,o.student_id,'duplicate_no',v_no,'รอ'||v_no||'-'||o.source_row_no,o.source_row_no)
    on conflict(school_id,person_key) do nothing;
  end loop;
end $do$;
