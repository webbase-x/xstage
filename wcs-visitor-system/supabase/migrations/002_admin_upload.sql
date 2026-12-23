create policy wcs_admin_upload on storage.objects for insert to authenticated
with check (bucket_id='visitor-photos' and public.wcs_role()='admin'
 and name ~ ('^'||auth.uid()::text||'/[0-9a-f-]{36}[.]jpg$'));
