-- VISITOR v1.9.5: a member chooses which departments list them as a recipient.
-- p_ids null = read only. Only the caller's own contact rows are ever changed.
begin;
create function visitor_private.my_departments(p_org uuid,p_ids uuid[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); me visitor_private.memberships%rowtype;
begin
 if u is null then raise exception 'google_required' using errcode='42501'; end if;
 select * into me from visitor_private.memberships where org_id=p_org and user_id=u and active;
 if not found then raise exception 'forbidden' using errcode='42501'; end if;
 if p_ids is not null then
  if exists(select 1 from unnest(p_ids) x(id) where not exists(select 1 from visitor_private.departments d where d.org_id=p_org and d.id=x.id and d.active)) then raise exception 'invalid_department'; end if;
  -- Rows in disabled departments are left as they are.
  update visitor_private.contacts c set active=(c.department_id=any(p_ids)), name=me.display_name
   from visitor_private.departments d
   where c.org_id=p_org and c.user_id=u and d.org_id=c.org_id and d.id=c.department_id and d.active;
  insert into visitor_private.contacts(org_id,department_id,name,user_id)
   select p_org,x.id,me.display_name,u from (select distinct unnest(p_ids) id) x
   where not exists(select 1 from visitor_private.contacts c where c.org_id=p_org and c.user_id=u and c.department_id=x.id);
  perform visitor_private.log_event(p_org,u,'my_departments');
 end if;
 return jsonb_build_object('ids',coalesce((select jsonb_agg(distinct c.department_id) from visitor_private.contacts c join visitor_private.departments d on d.org_id=c.org_id and d.id=c.department_id and d.active where c.org_id=p_org and c.user_id=u and c.active),'[]'::jsonb));
end $$;
create function public.visitor_my_departments(p_org uuid,p_ids uuid[] default null) returns jsonb
language sql security invoker set search_path='' as $$select visitor_private.my_departments(p_org,p_ids)$$;
revoke all on function visitor_private.my_departments(uuid,uuid[]),public.visitor_my_departments(uuid,uuid[]) from public,anon,authenticated,service_role;
grant execute on function visitor_private.my_departments(uuid,uuid[]),public.visitor_my_departments(uuid,uuid[]) to authenticated;
commit;
