-- Show the current app name in messages, defaults and role descriptions.
do $$
declare r record;
begin
  for r in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('lao_complete_invitation','lao_save_personnel_authority','lao_school_setup_status')
  loop
    execute replace(replace(pg_get_functiondef(r.oid),
      '''LAO-EMS''', '''X-Stage EduSpace'''),
      'LAO-EMS', 'X-Stage EduSpace');
  end loop;
end $$;

alter table public.lao_drive_connections alter column root_folder_name set default 'X-Stage EduSpace';
alter table public.lao_school_settings alter column drive_root_folder_name set default 'X-Stage EduSpace';
update public.lao_roles set description=replace(description,'LAO-EMS','X-Stage EduSpace') where description like '%LAO-EMS%';
