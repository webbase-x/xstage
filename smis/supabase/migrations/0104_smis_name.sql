-- Show the current app name in messages, defaults and role descriptions.
do $$
declare r record; old_name text := 'X-Stage ' || 'Edu' || 'Space';
begin
  for r in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('lao_complete_invitation','lao_save_personnel_authority','lao_school_setup_status')
  loop
    execute replace(pg_get_functiondef(r.oid), old_name, 'X-Stage SMIS');
  end loop;
  update public.lao_roles set description=replace(description, old_name, 'X-Stage SMIS') where position(old_name in description)>0;
end $$;

alter table public.lao_drive_connections alter column root_folder_name set default 'X-Stage SMIS';
alter table public.lao_school_settings alter column drive_root_folder_name set default 'X-Stage SMIS';
