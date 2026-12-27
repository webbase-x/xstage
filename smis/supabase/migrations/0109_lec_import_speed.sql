-- นำเข้า LEC ไม่ให้เกินเวลา: หาเลขซ้ำในไฟล์ครั้งเดียว แทนการสแกนทั้งไฟล์ทุกแถว
do $m$
declare d text; a text;
begin
  select pg_get_functiondef(oid) into d from pg_proc where pronamespace='public'::regnamespace and proname='lao_lec_guard_row';
  a:=substring(d from '(  select exists\(select 1 from jsonb_array_elements\(p_rows\) r.*?into v_dup;\n)');
  if a is null then raise exception 'dup block not found'; end if;
  d:=replace(d,a,E'  -- p_rows คือรายการเลขที่ซ้ำในไฟล์ ซึ่งตัวนำเข้าคำนวณไว้ครั้งเดียว\n  v_dup:=coalesce(p_rows ? p_no,false);\n');
  execute d;

  select pg_get_functiondef(oid) into d from pg_proc where pronamespace='public'::regnamespace and proname='lao_import_lec_students';
  if position('v_dup_numbers' in d)=0 then
    d:=replace(d,E'  v_row jsonb; c jsonb;',E'  v_dup_numbers jsonb;\n  v_row jsonb; c jsonb;');
    d:=replace(d,E'  for v_row in select value from jsonb_array_elements(p_rows)\n  loop',
      E'  select coalesce(jsonb_object_agg(x.no,true),''{}''::jsonb) into v_dup_numbers from (\n    select nullif(btrim(r.value->''canonical''->>''student_no''),'''') as no\n    from jsonb_array_elements(p_rows) r\n    group by 1\n    having count(distinct coalesce(public.lao_normalize_lec_citizen_id(r.value->''canonical''->>''citizen_id''),''row''||(r.value->>''source_row_no'')))>1\n  ) x where x.no is not null;\n\n  for v_row in select value from jsonb_array_elements(p_rows)\n  loop');
    d:=replace(d,'c,p_rows,v_row_no) g;','c,v_dup_numbers,v_row_no) g;');
    if position('v_dup_numbers jsonb' in d)=0 or position('into v_dup_numbers' in d)=0 or position('c,v_dup_numbers,v_row_no' in d)=0 then raise exception 'patch import failed'; end if;
    execute d;
  end if;
end $m$;
alter function public.lao_import_lec_students_auto(uuid,text,bigint,text,text,integer,jsonb,jsonb,jsonb) set statement_timeout = '60s';
notify pgrst, 'reload schema';
