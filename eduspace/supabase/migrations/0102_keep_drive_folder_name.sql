create or replace function public.lao_save_school_settings(
  p_school_id uuid,p_timezone text default 'Asia/Bangkok',p_locale text default 'th-TH',
  p_default_file_visibility text default 'internal'
)
returns jsonb
language plpgsql security definer set search_path=public
as $$
declare v_uid uuid:=(select auth.uid()); v_lec_ready boolean;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if not public.lao_is_local_school_admin(p_school_id) then raise exception 'Only School Admin can configure this school'; end if;
  select source_system='LEC' and lec_last_batch_id is not null into v_lec_ready from public.lao_schools where id=p_school_id;
  if coalesce(v_lec_ready,false)=false then raise exception 'LEC must be imported before school settings can be confirmed'; end if;
  if p_timezone not in ('Asia/Bangkok') then raise exception 'Unsupported timezone'; end if;
  if p_locale not in ('th-TH','en-US') then raise exception 'Unsupported locale'; end if;
  if p_default_file_visibility not in ('private','internal','public') then raise exception 'Invalid file visibility'; end if;
  insert into public.lao_school_settings(
    school_id,timezone,locale,default_file_visibility,setup_confirmed_at,setup_confirmed_by
  ) values(p_school_id,p_timezone,p_locale,p_default_file_visibility,now(),v_uid)
  on conflict(school_id) do update set timezone=excluded.timezone,locale=excluded.locale,
    default_file_visibility=excluded.default_file_visibility,
    setup_confirmed_at=now(),setup_confirmed_by=v_uid,updated_at=now();
  insert into public.lao_audit_logs(organization_id,school_id,actor_user_id,action,entity_type,entity_id,after_data)
  select s.organization_id,p_school_id,v_uid,'school_settings_confirmed','school_settings',p_school_id::text,
    jsonb_build_object('timezone',p_timezone,'locale',p_locale,'default_file_visibility',p_default_file_visibility)
  from public.lao_schools s where s.id=p_school_id;
  return public.lao_school_setup_status(p_school_id);
end;
$$;
