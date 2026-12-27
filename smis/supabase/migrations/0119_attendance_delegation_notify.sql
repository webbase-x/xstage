-- มอบหมายเช็กแทนแล้วแจ้งเตือนในแอปถึงครูที่รับมอบ (แจ้งซ้ำได้โดยผู้มอบหมาย/ผู้ดูแล)
create function public.lao_attendance_notify(p_id uuid)
returns void language plpgsql security definer set search_path=public as $f$
declare d public.lao_attendance_delegations; v_user uuid; v_room text; v_from text; v_title text; v_body text; v_key text;
begin
  select * into d from public.lao_attendance_delegations where id=p_id;
  if d.id is null or not (d.granted_by=auth.uid() or public.lao_is_local_school_admin(d.school_id)) then
    raise exception 'แจ้งเตือนได้เฉพาะผู้มอบหมายหรือผู้ดูแล';
  end if;
  select user_id into v_user from public.lao_personnel_accounts where school_id=d.school_id and personnel_id=d.personnel_id limit 1;
  if v_user is null then raise exception 'ครูคนนี้ยังไม่มีบัญชีในแอป'; end if;
  v_room:=replace(replace(replace(d.grade_level,'ประถมศึกษาปีที่ ','ป.'),'มัธยมศึกษาปีที่ ','ม.'),'อนุบาลปีที่ ','อ.')||'/'||d.classroom;
  select coalesce(
    (select concat_ws('',p.prefix,p.first_name_th,' ',p.last_name_th) from public.lao_personnel_accounts pa
      join public.lao_personnel p on p.id=pa.personnel_id where pa.school_id=d.school_id and pa.user_id=auth.uid() limit 1),
    (select display_name from public.lao_profiles where user_id=auth.uid()),'ผู้ดูแล') into v_from;
  v_title:='ฝากเช็กชื่อ '||v_room;
  v_body:='จาก '||v_from||' · '||to_char(d.starts_on,'DD/MM/')||(extract(year from d.starts_on)::int+543)
    ||case when d.ends_on<>d.starts_on then ' ถึง '||to_char(d.ends_on,'DD/MM/')||(extract(year from d.ends_on)::int+543) else '' end;
  v_key:=d.grade_level||'|'||d.classroom;
  update public.lao_notifications set created_at=now(),title=v_title,body=v_body
    where user_id=v_user and notification_type='attendance_delegation' and entity_id=v_key and read_at is null;
  if not found then
    insert into public.lao_notifications(user_id,organization_id,school_id,notification_type,title,body,entity_type,entity_id)
    select v_user,s.organization_id,d.school_id,'attendance_delegation',v_title,v_body,'attendance_room',v_key
    from public.lao_schools s where s.id=d.school_id;
  end if;
end $f$;
revoke execute on function public.lao_attendance_notify(uuid) from public, anon;
grant execute on function public.lao_attendance_notify(uuid) to authenticated;

create or replace function public.lao_attendance_delegate(p_school_id uuid, p_grade_level text, p_classroom text, p_personnel_id uuid, p_starts date, p_ends date)
returns uuid language plpgsql security definer set search_path=public as $f$
declare v_info jsonb; v_today date:=(now() at time zone 'Asia/Bangkok')::date; v_id uuid;
begin
  v_info:=public.lao_attendance_delegation(p_school_id,p_grade_level,p_classroom);
  if v_info->>'can_grant' is null then raise exception 'ไม่มีสิทธิ์มอบหมายห้องนี้'; end if;
  if p_starts is null or p_ends is null or p_ends<p_starts or p_starts<v_today then raise exception 'ช่วงวันที่ไม่ถูกต้อง'; end if;
  if v_info->>'can_grant'='today' and (p_starts<>v_today or p_ends<>v_today) then raise exception 'ครูในสายชั้นมอบหมายได้เฉพาะวันนี้'; end if;
  if not exists(select 1 from jsonb_array_elements(v_info->'teachers') t where t->>'personnel_id'=p_personnel_id::text) then
    raise exception 'เลือกครูที่สมัครและอนุมัติแล้ว';
  end if;
  delete from public.lao_attendance_delegations where school_id=p_school_id and grade_level=p_grade_level and classroom=p_classroom
    and personnel_id=p_personnel_id and granted_by=auth.uid();
  insert into public.lao_attendance_delegations(school_id,grade_level,classroom,personnel_id,starts_on,ends_on,granted_by)
  values(p_school_id,p_grade_level,p_classroom,p_personnel_id,p_starts,p_ends,auth.uid()) returning id into v_id;
  perform public.lao_attendance_notify(v_id);
  return v_id;
end $f$;

