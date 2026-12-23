create table public.wcs_teachers(
 id uuid primary key default gen_random_uuid(), user_id uuid unique references auth.users on delete set null,
 full_name text not null, department text not null, room text, link_code text unique, link_until timestamptz,
 line_user_id text unique, is_active boolean not null default true, created_at timestamptz default now(),
 unique(id,user_id));
create table public.wcs_profiles(
 id uuid primary key references auth.users on delete cascade, role text not null check(role in ('guard','teacher','admin')),
 display_name text not null, teacher_id uuid unique references public.wcs_teachers,
 created_at timestamptz default now(), check((role='teacher')=(teacher_id is not null)));
create table public.wcs_app_settings(
 id int primary key default 1 check(id=1),
 school_name text not null default 'โรงเรียนวรนารีเฉลิม จังหวัดสงขลา',
 school_subtitle text not null default 'ในพระอุปถัมภ์สมเด็จพระเจ้าพี่นางเธอ เจ้าฟ้ากัลยาณิวัฒนา กรมหลวงนราธิวาสราชนครินทร์',
 collect_address boolean not null default false, retention_days int not null default 60 check(retention_days between 1 and 3650),
 notify_mode text not null default 'BOTH' check(notify_mode in ('WEB_PUSH_ONLY','LINE_ONLY','BOTH','WEB_PUSH_FALLBACK_LINE')),
 line_include_photo boolean not null default false, updated_at timestamptz default now());
insert into public.wcs_app_settings default values;
create table public.wcs_push_subscriptions(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,
 teacher_id uuid references public.wcs_teachers on delete cascade,endpoint text not null unique,
 p256dh text not null,auth text not null,device_label text,is_active boolean not null default true,
 last_used_at timestamptz default now(),created_at timestamptz default now());
create index wcs_push_owner on public.wcs_push_subscriptions(user_id);
create sequence public.wcs_pass_seq;
create table public.wcs_visitor_logs(
 visit_id uuid primary key default gen_random_uuid(), pass_no text unique not null,
 entry_method text not null check(entry_method in ('SMARTCARD','OCR_OTHER','WEBCAM_MANUAL','DELIVERY')),
 full_name text not null,address text,photo_path text unique,purpose text not null,
 teacher_id uuid references public.wcs_teachers, contact_person text not null,vehicle_plate text,
 qr_token uuid not null unique default gen_random_uuid(),
 web_push_status text not null default 'PENDING' check(web_push_status in ('PENDING','SENT','NO_SUBSCRIPTION','DISABLED','FAILED')),
 line_notify_status text not null default 'PENDING' check(line_notify_status in ('PENDING','SENT','SKIPPED_NO_LINE','DISABLED','FAILED')),
 teacher_ack_status text not null default 'WAITING' check(teacher_ack_status in ('WAITING','ACKNOWLEDGED','ON_THE_WAY')),
 teacher_ack_at timestamptz,check_in_at timestamptz not null default now(),check_out_at timestamptz,
 recorded_by uuid not null references auth.users, expires_at timestamptz not null,last_notify_at timestamptz,
 check(length(trim(full_name)) between 1 and 120 and length(trim(purpose)) between 1 and 200),
 check(regexp_replace(full_name||purpose||contact_person||coalesce(vehicle_plate,'')||coalesce(address,''),'[^0-9๐-๙]','','g') !~ '[0-9๐-๙]{13}'),
 check(photo_path is null or photo_path=recorded_by::text||'/'||visit_id::text||'.jpg'));
create index wcs_expiry on public.wcs_visitor_logs(expires_at);
create index wcs_recent on public.wcs_visitor_logs(check_in_at desc);
create index wcs_waiting on public.wcs_visitor_logs(teacher_id,check_out_at);
alter publication supabase_realtime add table public.wcs_visitor_logs;

create function public.wcs_role() returns text language sql stable security definer set search_path='' as $$
 select role from public.wcs_profiles p where p.id=auth.uid() and (role<>'teacher' or exists
 (select 1 from public.wcs_teachers t where t.id=p.teacher_id and t.user_id=p.id and t.is_active))
$$;
create function public.wcs_before() returns trigger language plpgsql security definer set search_path='' as $$
declare cfg public.wcs_app_settings; r text:=public.wcs_role();
begin
 if TG_OP='INSERT' then
  select * into strict cfg from public.wcs_app_settings;
  new.recorded_by:=auth.uid();
  new.pass_no:='WCS-'||to_char(now() at time zone 'Asia/Bangkok','YYYYMMDD')||'-'||nextval('public.wcs_pass_seq');
  new.expires_at:=now()+make_interval(days=>cfg.retention_days);
  if not cfg.collect_address then new.address:=null; end if;
  if new.teacher_id is not null then
   select full_name into strict new.contact_person from public.wcs_teachers where id=new.teacher_id and is_active;
  end if;
 elsif auth.role()='authenticated' and r is distinct from 'admin' then
  if old.check_out_at is not null then raise exception 'closed'; end if;
  if r='guard' and new.check_out_at is not null and
   to_jsonb(new)-'check_out_at'=to_jsonb(old)-'check_out_at' then new.check_out_at:=now();
  elsif r='teacher' and new.teacher_ack_status<>'WAITING' and
   to_jsonb(new)-'teacher_ack_status'=to_jsonb(old)-'teacher_ack_status' then new.teacher_ack_at:=now();
  else raise exception 'denied'; end if;
 end if;
 return new;
end $$;
create trigger wcs_validate before insert or update on public.wcs_visitor_logs for each row execute function public.wcs_before();
do $$
declare t text;
begin
 foreach t in array array['wcs_profiles','wcs_teachers','wcs_app_settings','wcs_push_subscriptions','wcs_visitor_logs'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant all on public.%I to service_role',t);
 execute format('grant select on public.%I to authenticated',t);
 if t not in ('wcs_push_subscriptions','wcs_profiles') then
 execute format('create policy manage on public.%I for all to authenticated using (public.wcs_role()=''admin'') with check (public.wcs_role()=''admin'')',t);
 end if;
 end loop;
end $$;
grant insert,update,delete on public.wcs_teachers,public.wcs_push_subscriptions to authenticated;
grant update on public.wcs_app_settings to authenticated;
grant insert(visit_id,entry_method,full_name,address,photo_path,purpose,teacher_id,contact_person,vehicle_plate),update,delete on public.wcs_visitor_logs to authenticated;
create policy self on public.wcs_profiles for select to authenticated using(id=auth.uid());
create policy settings on public.wcs_app_settings for select to authenticated using(public.wcs_role() is not null);
create policy devices on public.wcs_push_subscriptions for all to authenticated using(user_id=auth.uid())
 with check(user_id=auth.uid() and public.wcs_role() is not null and teacher_id is not distinct from
 (select teacher_id from public.wcs_profiles where id=auth.uid()));
create policy register on public.wcs_visitor_logs for insert to authenticated with check(public.wcs_role()='guard' and recorded_by=auth.uid());
create policy recent on public.wcs_visitor_logs for select to authenticated using(public.wcs_role()='guard' and
 (check_out_at is null or (check_in_at at time zone 'Asia/Bangkok')::date=(now() at time zone 'Asia/Bangkok')::date));
create policy leave_school on public.wcs_visitor_logs for update to authenticated using(public.wcs_role()='guard' and check_out_at is null) with check(public.wcs_role()='guard');
create policy assigned on public.wcs_visitor_logs for select to authenticated using(public.wcs_role()='teacher' and teacher_id=(select teacher_id from public.wcs_profiles where id=auth.uid()));
create policy acknowledge on public.wcs_visitor_logs for update to authenticated using(public.wcs_role()='teacher' and teacher_id=(select teacher_id from public.wcs_profiles where id=auth.uid()));
create view public.wcs_teachers_public_list with(security_barrier=true) as
 select t.id,t.full_name,t.department,t.room,t.line_user_id is not null as has_line_linked,
 (select count(*)::int from public.wcs_push_subscriptions s where s.teacher_id=t.id and s.user_id=t.user_id and s.is_active) web_push_device_count
 from public.wcs_teachers t where t.is_active and public.wcs_role() is not null;
revoke all on public.wcs_teachers_public_list from public,anon,authenticated;
grant select on public.wcs_teachers_public_list to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('visitor-photos','visitor-photos',false,1048576,array['image/jpeg']);
create policy wcs_upload on storage.objects for insert to authenticated with check(bucket_id='visitor-photos' and public.wcs_role()='guard'
 and name ~ ('^'||auth.uid()::text||'/[0-9a-f-]{36}[.]jpg$'));
create function public.wcs_checkout(token uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if public.wcs_role() is distinct from 'guard' then raise exception 'denied'; end if;
 update public.wcs_visitor_logs set check_out_at=now() where qr_token=token and check_out_at is null;
 return found;
end $$;
create function public.wcs_orphans() returns table(path text) language sql security definer set search_path='' as $$
 select name from storage.objects o where bucket_id='visitor-photos' and created_at<now()-interval '1 day'
 and not exists(select from public.wcs_visitor_logs v where v.photo_path=o.name) limit 500
$$;
revoke all on function public.wcs_orphans() from public,anon,authenticated;
grant execute on function public.wcs_orphans() to service_role;
revoke all on function public.wcs_checkout(uuid), public.wcs_role() from public,anon;
grant execute on function public.wcs_checkout(uuid), public.wcs_role() to authenticated,service_role;
