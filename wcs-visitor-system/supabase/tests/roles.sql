begin;
insert into auth.users(id) select ('fa300000-0000-4000-8000-00000000000'||i)::uuid from generate_series(1,3)i;
insert into public.wcs_teachers(id,user_id,full_name,department) values('fa300000-0000-4000-8000-000000000002','fa300000-0000-4000-8000-000000000002','Test','Test');
insert into public.wcs_profiles(id,role,display_name,teacher_id) values
('fa300000-0000-4000-8000-000000000001','guard','G',null),
('fa300000-0000-4000-8000-000000000002','teacher','T','fa300000-0000-4000-8000-000000000002'),
('fa300000-0000-4000-8000-000000000003','admin','A',null);
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"fa300000-0000-4000-8000-000000000001"}';
insert into public.wcs_visitor_logs(entry_method,full_name,purpose,teacher_id,contact_person,address)
values ('SMARTCARD','Test','Test','fa300000-0000-4000-8000-000000000002','test','hidden'),('DELIVERY','Other','Test',null,'test',null);
do $$begin
 assert not exists(select from public.wcs_teachers);
 assert exists(select from public.wcs_teachers_public_list);
 begin
 update public.wcs_visitor_logs set purpose='blocked' where recorded_by=auth.uid();
 raise exception 'bad permissions';
 exception when raise_exception then if sqlerrm<>'denied' then raise; end if; end;
end$$;
set local request.jwt.claims='{"role":"authenticated","sub":"fa300000-0000-4000-8000-000000000002"}';
do $$begin
 assert (select count(*) from public.wcs_visitor_logs)=1;
 update public.wcs_visitor_logs set teacher_ack_status='ON_THE_WAY';
 assert exists(select from public.wcs_visitor_logs where teacher_ack_at is not null);
end$$;
set local request.jwt.claims='{"role":"authenticated","sub":"fa300000-0000-4000-8000-000000000003"}';
do $$begin assert exists(select from public.wcs_teachers);end$$;
set local request.jwt.claims='{"role":"authenticated","sub":"fa300000-0000-4000-8000-000000000001"}';
select public.wcs_checkout(qr_token) from public.wcs_visitor_logs where recorded_by=auth.uid();
rollback;
