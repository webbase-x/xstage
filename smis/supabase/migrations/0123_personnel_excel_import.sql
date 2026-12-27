-- นำเข้าบุคลากรจากไฟล์ Excel/CSV โดยผู้ใช้ในแอป: ตรวจตัวอย่างก่อน (p_dry_run) แล้วจึงบันทึก
-- คนใหม่ = เพิ่ม, คนเดิม (ชื่อ-สกุลตรง) = เติมเฉพาะช่องที่ว่าง ไม่เขียนทับข้อมูลเดิม
create or replace function public.lao_personnel_import(p_school_id uuid, p_rows jsonb, p_dry_run boolean default true)
returns jsonb
language plpgsql
security definer
set search_path=''
as $fn$
declare
  v_uid uuid:=(select auth.uid());
  r record; old public.lao_personnel;
  v_first text; v_last text; v_key text; v_no text; v_mail text; v_status text; v_reason text; v_fill text[];
  v_keys text[]:='{}'; v_nos text[]:='{}'; v_mails text[]:='{}';
  v_out jsonb:='[]'::jsonb; n_new int:=0; n_fill int:=0; n_same int:=0; n_skip int:=0; v_count int;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not public.lao_can_manage_personnel(p_school_id) then raise exception 'ไม่มีสิทธิ์จัดการทะเบียนบุคลากร'; end if;
  if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)>500 then raise exception 'นำเข้าได้ครั้งละไม่เกิน 500 รายการ'; end if;

  for r in
    select ord, nullif(btrim(e->>'prefix'),'') prefix, btrim(coalesce(e->>'first_name_th','')) first_name,
           btrim(coalesce(e->>'last_name_th','')) last_name, coalesce(nullif(btrim(e->>'personnel_type'),''),'other') ptype,
           nullif(btrim(e->>'position_title'),'') position_title, nullif(btrim(e->>'academic_standing'),'') standing,
           nullif(btrim(e->>'employee_no'),'') employee_no, nullif(lower(btrim(e->>'email')),'') email, nullif(btrim(e->>'phone'),'') phone
    from jsonb_array_elements(p_rows) with ordinality as x(e,ord)
  loop
    v_first:=r.first_name; v_last:=r.last_name; v_no:=r.employee_no; v_mail:=r.email;
    v_key:=regexp_replace(v_first||v_last,'\s+','','g'); v_status:=null; v_reason:=null; v_fill:='{}'; old:=null;

    select count(*) into v_count from public.lao_personnel p
      where p.school_id=p_school_id and regexp_replace(p.first_name_th||p.last_name_th,'\s+','','g')=v_key;

    if v_first='' or v_last='' then v_status:='skip'; v_reason:='ไม่มีชื่อหรือนามสกุล';
    elsif v_key=any(v_keys) then v_status:='skip'; v_reason:='ชื่อซ้ำกันในไฟล์';
    elsif v_count>1 then v_status:='skip'; v_reason:='ในทะเบียนมีชื่อนี้มากกว่า 1 คน';
    elsif v_no is not null and (v_no=any(v_nos) or exists(select 1 from public.lao_personnel p where p.school_id=p_school_id and p.employee_no=v_no and regexp_replace(p.first_name_th||p.last_name_th,'\s+','','g')<>v_key)) then v_status:='skip'; v_reason:='เลขประจำตัวบุคลากรซ้ำกับคนอื่น';
    elsif v_mail is not null and (v_mail=any(v_mails) or exists(select 1 from public.lao_personnel p where p.school_id=p_school_id and lower(p.email)=v_mail and regexp_replace(p.first_name_th||p.last_name_th,'\s+','','g')<>v_key)) then v_status:='skip'; v_reason:='อีเมลซ้ำกับคนอื่น';
    end if;

    if v_status is null and v_count=1 then
      select * into old from public.lao_personnel p where p.school_id=p_school_id and regexp_replace(p.first_name_th||p.last_name_th,'\s+','','g')=v_key;
      if coalesce(old.prefix,'')='' and r.prefix is not null then v_fill:=array_append(v_fill,'คำนำหน้า'); end if;
      if coalesce(old.position_title,'')='' and r.position_title is not null then v_fill:=array_append(v_fill,'ตำแหน่ง'); end if;
      if coalesce(old.academic_standing,'')='' and r.standing is not null then v_fill:=array_append(v_fill,'วิทยฐานะ'); end if;
      if coalesce(old.employee_no,'')='' and v_no is not null then v_fill:=array_append(v_fill,'เลขประจำตัว'); end if;
      if coalesce(old.email,'')='' and v_mail is not null then v_fill:=array_append(v_fill,'อีเมล'); end if;
      if coalesce(old.phone,'')='' and r.phone is not null then v_fill:=array_append(v_fill,'โทรศัพท์'); end if;
      if cardinality(v_fill)=0 then v_status:='same';
      else
        v_status:='fill';
        if not p_dry_run then
          update public.lao_personnel p set
            prefix=coalesce(nullif(p.prefix,''),r.prefix), position_title=coalesce(nullif(p.position_title,''),r.position_title),
            academic_standing=coalesce(nullif(p.academic_standing,''),r.standing), employee_no=coalesce(nullif(p.employee_no,''),v_no),
            email=coalesce(nullif(p.email,''),v_mail), phone=coalesce(nullif(p.phone,''),r.phone), updated_by=v_uid, updated_at=now()
          where p.id=old.id;
        end if;
      end if;
    elsif v_status is null then
      v_status:='new';
      if not p_dry_run then
        insert into public.lao_personnel(school_id,prefix,first_name_th,last_name_th,personnel_type,position_title,academic_standing,employee_no,email,phone,source_type,created_by,updated_by)
        values(p_school_id,r.prefix,v_first,v_last,
          case when r.ptype in ('executive','teacher','educational_staff','support_staff','contract_employee','general_employee') then r.ptype else 'other' end,
          r.position_title,r.standing,v_no,v_mail,r.phone,'import',v_uid,v_uid);
      end if;
    end if;

    if v_status<>'skip' then
      v_keys:=array_append(v_keys,v_key);
      if v_no is not null then v_nos:=array_append(v_nos,v_no); end if;
      if v_mail is not null then v_mails:=array_append(v_mails,v_mail); end if;
    end if;
    if v_status='new' then n_new:=n_new+1; elsif v_status='fill' then n_fill:=n_fill+1; elsif v_status='same' then n_same:=n_same+1; else n_skip:=n_skip+1; end if;
    v_out:=v_out||jsonb_build_object('row',r.ord,'name',btrim(coalesce(r.prefix,'')||v_first||' '||v_last),'status',v_status,'reason',v_reason,'fill',to_jsonb(v_fill));
  end loop;

  return jsonb_build_object('dry_run',p_dry_run,'new',n_new,'fill',n_fill,'same',n_same,'skip',n_skip,'rows',v_out);
end
$fn$;
revoke all on function public.lao_personnel_import(uuid,jsonb,boolean) from public, anon;
grant execute on function public.lao_personnel_import(uuid,jsonb,boolean) to authenticated;
