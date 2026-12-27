-- คำขอเข้าร่วมถูกจัดการแล้ว ให้แจ้งเตือนของผู้ตรวจทุกคนเป็นอ่านแล้ว
create or replace function public.lao_join_notice_mark_read()
returns trigger language plpgsql security definer set search_path='' as $f$
begin
  if old.status='pending_review' and new.status<>'pending_review' then
    update public.lao_notifications set read_at=now()
      where entity_type='personnel_join_request' and entity_id=new.id::text
        and notification_type in ('personnel_join_request','personnel_join_requested') and read_at is null;
  end if;
  return new;
end $f$;
revoke all on function public.lao_join_notice_mark_read() from public,anon,authenticated;
drop trigger if exists lao_join_notice_read on public.lao_personnel_join_requests;
create trigger lao_join_notice_read after update of status on public.lao_personnel_join_requests
for each row execute function public.lao_join_notice_mark_read();
update public.lao_notifications n set read_at=now()
  from public.lao_personnel_join_requests r
  where n.entity_type='personnel_join_request' and n.entity_id=r.id::text and r.status<>'pending_review'
    and n.notification_type in ('personnel_join_request','personnel_join_requested') and n.read_at is null;
