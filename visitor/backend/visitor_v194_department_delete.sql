-- VISITOR v1.9.4: owners/admins may delete a department.
-- Existing cascades remove its contacts and follows; past visits keep department_name.
begin;
create function visitor_private.department_delete(p_org uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception 'google_required' using errcode='42501'; end if;
 if coalesce(visitor_private.role_for(p_org,u),'') not in ('owner','admin') then raise exception 'forbidden' using errcode='42501'; end if;
 delete from visitor_private.departments where org_id=p_org and id=p_id;
 if not found then raise exception 'invalid_department'; end if;
 perform visitor_private.log_event(p_org,u,'department_delete');
 return jsonb_build_object('ok',true);
end $$;
create function public.visitor_department_delete(p_org uuid,p_id uuid) returns jsonb
language sql security invoker set search_path='' as $$select visitor_private.department_delete(p_org,p_id)$$;
revoke all on function visitor_private.department_delete(uuid,uuid),public.visitor_department_delete(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function visitor_private.department_delete(uuid,uuid),public.visitor_department_delete(uuid,uuid) to authenticated;
commit;
