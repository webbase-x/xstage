-- Public aggregate counters only; no account identifiers or raw view data are exposed.
create schema if not exists xstage_stats_internal;
revoke all on schema xstage_stats_internal from public,anon,authenticated;
create table if not exists public.xstage_app_stats (
 app_id text primary key check(app_id in ('apps-portal','karaoke-web','karaoke-pc','touchpad','download-manager','timeasset','ag06-studio','studio-pro','karaoke-android','mirror-ios-pc','mirror-android-pc','mirror-tv','file-share','cctv-cloud','mirror-pc')),
 view_count bigint not null default 0 check(view_count>=0),
 download_clicks bigint not null default 0 check(download_clicks>=0)
);
alter table public.xstage_app_stats enable row level security;
revoke all on public.xstage_app_stats from public,anon,authenticated;
grant select on public.xstage_app_stats to anon,authenticated;
drop policy if exists xstage_app_stats_read on public.xstage_app_stats;
create policy xstage_app_stats_read on public.xstage_app_stats for select to anon,authenticated using (true);
insert into public.xstage_app_stats(app_id,download_clicks)
select a.app_id, (select count(*) from public.xstage_download_events e where e.app_id=a.app_id and e.event_type='download_clicked')
from unnest(array['apps-portal','karaoke-web','karaoke-pc','touchpad','download-manager','timeasset','ag06-studio','studio-pro','karaoke-android','mirror-ios-pc','mirror-android-pc','mirror-tv','file-share','cctv-cloud','mirror-pc']) a(app_id) on conflict (app_id) do nothing;
create table if not exists public.xstage_app_view_events (
 app_id text not null references public.xstage_app_stats(app_id),
 session_token uuid not null,
 viewed_on date not null default current_date,
 primary key(app_id,session_token,viewed_on)
);
alter table public.xstage_app_view_events enable row level security;
revoke all on public.xstage_app_view_events from public,anon,authenticated;
grant insert(app_id,session_token) on public.xstage_app_view_events to anon,authenticated;
drop policy if exists xstage_app_views_insert on public.xstage_app_view_events;
create policy xstage_app_views_insert on public.xstage_app_view_events for insert to anon,authenticated with check(viewed_on=current_date);
create or replace function xstage_stats_internal.count_view()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.xstage_app_stats set view_count=view_count+1 where app_id=new.app_id;
 return new;
end; $$;
revoke all on function xstage_stats_internal.count_view() from public,anon,authenticated;
drop trigger if exists xstage_count_view on public.xstage_app_view_events;
create trigger xstage_count_view after insert on public.xstage_app_view_events for each row execute function xstage_stats_internal.count_view();
create or replace function xstage_stats_internal.count_download()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.event_type='download_clicked' then
 update public.xstage_app_stats set download_clicks=download_clicks+1 where app_id=new.app_id;
 end if;
 return new;
end; $$;
revoke all on function xstage_stats_internal.count_download() from public,anon,authenticated;
drop trigger if exists xstage_count_download on public.xstage_download_events;
create trigger xstage_count_download after insert on public.xstage_download_events for each row execute function xstage_stats_internal.count_download();
