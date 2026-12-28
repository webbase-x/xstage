-- ทุกการแจ้งเตือนใหม่ส่งพุชถึงเครื่องที่เปิดสวิตช์ไว้
create extension if not exists pg_net;
alter table public.lao_push_config add column if not exists hook_secret text;
update public.lao_push_config set hook_secret=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','') where hook_secret is null;

create or replace function public.lao_notification_push()
returns trigger language plpgsql security definer set search_path='' as $f$
declare v_secret text;
begin
  -- ฝากเช็กชื่อส่งพุชจากปุ่มในแอปอยู่แล้ว
  if new.notification_type='attendance_delegation' then return new; end if;
  if not exists(select 1 from public.lao_push_subscriptions s where s.user_id=new.user_id) then return new; end if;
  select hook_secret into v_secret from public.lao_push_config;
  if v_secret is null then return new; end if;
  perform net.http_post(
    url:='https://xnpzkhjodokvcgzovlxx.supabase.co/functions/v1/lao-push-notify',
    headers:=jsonb_build_object('Content-Type','application/json','x-smis-hook',v_secret),
    body:=jsonb_build_object('id',new.id));
  return new;
exception when others then
  return new; -- พุชล้มเหลวต้องไม่ทำให้งานหลักล้ม
end $f$;
revoke all on function public.lao_notification_push() from public,anon,authenticated;
drop trigger if exists lao_notification_push on public.lao_notifications;
create trigger lao_notification_push after insert on public.lao_notifications
for each row execute function public.lao_notification_push();
