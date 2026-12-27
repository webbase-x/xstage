-- กันเลขประจำตัวซ้ำเขียนทับนักเรียนคนอื่น และเก็บรายการ "รอแก้ไข"
create table if not exists public.lao_student_holds (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.lao_schools(id) on delete cascade,
  person_key text not null,
  student_id uuid references public.lao_students(id) on delete cascade,
  kind text not null check (kind in ('duplicate_no','mismatch','citizen_changed')),
  status text not null default 'open' check (status in ('open','fixed_app','resolved')),
  file_student_no text,
  temp_student_no text,
  file_citizen_id text,
  row_no integer,
  updated_at timestamptz not null default now(),
  unique (school_id,person_key)
);
alter table public.lao_student_holds enable row level security;
revoke all on public.lao_student_holds from anon,authenticated;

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
    update public.lao_student_holds set status='resolved',updated_at=now() where school_id=p_school and person_key=v_key and status<>'resolved';
    o_student_no:=p_no; return;
  end if;

  select exists(select 1 from jsonb_array_elements(p_rows) r
    where nullif(btrim(r.value->'canonical'->>'student_no'),'')=p_no
      and coalesce((r.value->>'source_row_no')::integer,0)<>p_row_no
      and (p_citizen is null or public.lao_normalize_lec_citizen_id(r.value->'canonical'->>'citizen_id') is distinct from p_citizen)) into v_dup;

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
revoke all on function public.lao_lec_guard_row(uuid,text,text,jsonb,jsonb,integer) from public,anon,authenticated;

create or replace function public.lao_student_holds_list(p_school_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
begin
  if not public.lao_is_local_school_admin(p_school_id) then raise exception 'Access denied'; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',h.id,'kind',h.kind,'status',h.status,'file_student_no',h.file_student_no,'row_no',h.row_no,
      'student_id',s.id,'student_no',ss.student_no,
      'full_name',concat_ws('',s.prefix,s.first_name_th,' ',s.last_name_th),
      'room',(select concat_ws(' / ',e.grade_level,'ห้อง '||e.classroom) from public.lao_student_term_enrollments e
        join public.lao_terms t on t.id=e.term_id join public.lao_academic_years y on y.id=e.academic_year_id
        where e.school_id=p_school_id and e.student_id=s.id order by y.year_be desc,t.term_no desc limit 1),
      'other_name',(select concat_ws('',o.prefix,o.first_name_th,' ',o.last_name_th) from public.lao_student_school_records os
        join public.lao_students o on o.id=os.student_id
        where os.school_id=p_school_id and os.student_no=h.file_student_no and os.student_id<>s.id)
    ) order by h.status desc,h.updated_at desc),'[]'::jsonb)
    from public.lao_student_holds h
    cross join lateral (
      select coalesce(h.student_id,
        (select id from public.lao_students where citizen_id=h.person_key),
        (select student_id from public.lao_student_school_records where school_id=p_school_id and student_no=h.temp_student_no),
        (select x.id from public.lao_students x join public.lao_student_school_records xs on xs.student_id=x.id and xs.school_id=p_school_id
          where 'n:'||md5(concat_ws('|',x.first_name_th,x.last_name_th,x.birth_date::text))=h.person_key limit 1)) as sid
    ) f
    join public.lao_students s on s.id=f.sid
    join public.lao_student_school_records ss on ss.student_id=s.id and ss.school_id=p_school_id
    where h.school_id=p_school_id and h.status<>'resolved'
  );
end $fn$;

create or replace function public.lao_student_hold_resolve(p_school_id uuid,p_hold_id uuid,p_action text,p_student_no text default null)
returns void language plpgsql security definer set search_path to 'public' as $fn$
declare h public.lao_student_holds; v_sid uuid; v_no text;
begin
  if not public.lao_is_local_school_admin(p_school_id) then raise exception 'Access denied'; end if;
  select * into h from public.lao_student_holds where id=p_hold_id and school_id=p_school_id for update;
  if not found then raise exception 'ไม่พบรายการรอแก้ไข'; end if;
  select (x->>'student_id')::uuid into v_sid from jsonb_array_elements(public.lao_student_holds_list(p_school_id)) x where (x->>'id')::uuid=p_hold_id;
  if v_sid is null then raise exception 'ไม่พบนักเรียนของรายการนี้'; end if;

  if p_action='keep_app' and h.kind='mismatch' then
    update public.lao_student_holds set status='fixed_app',student_id=v_sid,updated_at=now() where id=h.id;
  elsif p_action='confirm_citizen' and h.kind='citizen_changed' then
    if exists(select 1 from public.lao_students where citizen_id=h.file_citizen_id and id<>v_sid) then
      raise exception 'เลขประชาชนนี้เป็นของนักเรียนคนอื่น';
    end if;
    update public.lao_students set citizen_id=h.file_citizen_id where id=v_sid;
    update public.lao_student_holds set status='resolved',student_id=v_sid,updated_at=now() where id=h.id;
  elsif (p_action='set_no' and h.kind<>'citizen_changed') or (p_action='use_file' and h.kind='mismatch') then
    v_no:=nullif(btrim(case when p_action='use_file' then h.file_student_no else p_student_no end),'');
    if v_no is null or v_no like 'รอ%' or length(v_no)>30 then raise exception 'กรุณากรอกเลขประจำตัวที่ถูกต้อง'; end if;
    if exists(select 1 from public.lao_student_school_records where school_id=p_school_id and student_no=v_no and student_id<>v_sid) then
      raise exception 'เลข % มีนักเรียนคนอื่นใช้อยู่',v_no;
    end if;
    update public.lao_student_school_records set student_no=v_no where school_id=p_school_id and student_id=v_sid;
    update public.lao_student_holds set status=case when v_no=file_student_no then 'resolved' else 'fixed_app' end,
      student_id=v_sid,updated_at=now() where id=h.id;
  else
    raise exception 'คำสั่งไม่ถูกต้อง';
  end if;
end $fn$;
revoke all on function public.lao_student_holds_list(uuid) from public,anon;
revoke all on function public.lao_student_hold_resolve(uuid,uuid,text,text) from public,anon;
grant execute on function public.lao_student_holds_list(uuid) to authenticated;
grant execute on function public.lao_student_hold_resolve(uuid,uuid,text,text) to authenticated;

do $do$
declare d text;
begin
  select pg_get_functiondef(oid) into d from pg_proc where pronamespace='public'::regnamespace and proname='lao_import_lec_students';
  if position('lao_lec_guard_row' in d)=0 then
    d := replace(d,$q$v_citizen:=public.lao_normalize_lec_citizen_id(c->>'citizen_id');$q$,
      $q$v_citizen:=public.lao_normalize_lec_citizen_id(c->>'citizen_id');
      select g.o_student_no,g.o_citizen into v_student_no,v_citizen
      from public.lao_lec_guard_row(p_school_id,v_student_no,v_citizen,c,p_rows,v_row_no) g;$q$);
    if position('lao_lec_guard_row' in d)=0 then raise exception 'patch import failed'; end if;
    execute d;
  end if;

  -- หน้านักเรียนเปิดที่ปีและภาคเรียนล่าสุดที่มีข้อมูล
  select pg_get_functiondef(oid) into d from pg_proc where pronamespace='public'::regnamespace and proname='lao_student_directory';
  if position('latest_with_data' in d)=0 then
    d := replace(d,'p_year_be,',$q$p_year_be,
    (select max(ay.year_be) from public.lao_academic_years ay join public.lao_student_term_enrollments x on x.academic_year_id=ay.id
      where ay.school_id=p_school_id), -- latest_with_data$q$);
    d := replace(d,'p_term_no,',$q$p_term_no,
    (select max(t.term_no) from public.lao_terms t join public.lao_academic_years ay on ay.id=t.academic_year_id
      join public.lao_student_term_enrollments x on x.term_id=t.id
      where ay.school_id=p_school_id and ay.year_be=v_year),$q$);
    if position('latest_with_data' in d)=0 then raise exception 'patch directory failed'; end if;
    execute d;
  end if;
end $do$;
