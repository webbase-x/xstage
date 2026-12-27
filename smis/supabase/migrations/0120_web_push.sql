-- แจ้งเตือนบนมือถือ (Web Push): กุญแจและอุปกรณ์ที่สมัครรับ อ่านได้เฉพาะฝั่งเซิร์ฟเวอร์
create table public.lao_push_config(
  id boolean primary key default true check (id),
  public_key text not null,
  private_key text not null
);
create table public.lao_push_subscriptions(
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  updated_at timestamptz not null default now()
);
create index on public.lao_push_subscriptions(user_id);
alter table public.lao_push_config enable row level security;
alter table public.lao_push_subscriptions enable row level security;
revoke all on public.lao_push_config, public.lao_push_subscriptions from anon, authenticated;

create function public.lao_push_subscribe(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path=public as $f$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_endpoint !~ '^https://([a-z0-9.-]+\.)?(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/' 
    or length(p_endpoint)>1000 or length(p_p256dh)>200 or length(p_auth)>100 then
    raise exception 'ข้อมูลแจ้งเตือนของอุปกรณ์ไม่ถูกต้อง';
  end if;
  insert into public.lao_push_subscriptions(endpoint,user_id,p256dh,auth) values(p_endpoint,auth.uid(),p_p256dh,p_auth)
  on conflict (endpoint) do update set user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth,updated_at=now();
end $f$;

create function public.lao_push_unsubscribe(p_endpoint text)
returns void language sql security definer set search_path=public as $f$
  delete from public.lao_push_subscriptions where endpoint=p_endpoint and user_id=auth.uid()
$f$;

revoke execute on function public.lao_push_subscribe(text,text,text), public.lao_push_unsubscribe(text) from public, anon;
grant execute on function public.lao_push_subscribe(text,text,text), public.lao_push_unsubscribe(text) to authenticated;
