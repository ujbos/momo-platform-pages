begin;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('momo-welcome-rules','momo-welcome-rules',false,10485760,array['application/pdf','application/octet-stream']);

alter table public.organization_welcome_guides
  add column rules_file_path text,
  add column rules_file_name text,
  drop constraint organization_welcome_guides_check,
  add constraint welcome_guide_content_check check (
    char_length(btrim(rules||dues||schedule))>0 or rules_file_path is not null
  ),
  add constraint welcome_rule_attachment_check check (
    (rules_file_path is null and rules_file_name is null) or
    (rules_file_path is not null and rules_file_name is not null
     and char_length(btrim(rules_file_name)) between 1 and 180
     and rules_file_path ~ ('^'||organization_id::text||'/[0-9a-f-]{36}[.](pdf|hwp|hwpx)$'))
  );
grant update(rules_file_path,rules_file_name) on public.organization_welcome_guides to authenticated;

alter policy welcome_checks_insert on public.organization_welcome_checks
 with check (user_id=(select auth.uid()) and exists (
  select 1 from public.organization_welcome_guides g where g.organization_id=organization_welcome_checks.organization_id
   and g.revision=organization_welcome_checks.revision
   and (
    (section='rules' and (char_length(btrim(g.rules))>0 or g.rules_file_path is not null))
     or (section='dues' and char_length(btrim(g.dues))>0)
     or (section='schedule' and char_length(btrim(g.schedule))>0)
   )
 ));

create policy welcome_rule_files_read on storage.objects for select to authenticated
 using (bucket_id='momo-welcome-rules' and (
  exists(select 1 from public.organization_welcome_guides g where g.rules_file_path=name)
  or exists (
   select 1 from public.organization_memberships m
   where m.organization_id::text=(storage.foldername(name))[1] and m.user_id=(select auth.uid())
    and m.status='active' and m.role in ('owner','admin')
  )
 ));

create policy welcome_rule_files_upload on storage.objects for insert to authenticated
 with check (bucket_id='momo-welcome-rules' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](pdf|hwp|hwpx)$' and exists (
   select 1 from public.organization_memberships m
   where m.organization_id::text=(storage.foldername(name))[1] and m.user_id=(select auth.uid())
    and m.status='active' and m.role in ('owner','admin')
 ));

create policy welcome_rule_files_remove_unused on storage.objects for delete to authenticated
 using (bucket_id='momo-welcome-rules'
  and not exists(select 1 from public.organization_welcome_guides g where g.rules_file_path=name)
  and exists (
    select 1 from public.organization_memberships m
    where m.organization_id::text=(storage.foldername(name))[1] and m.user_id=(select auth.uid())
     and m.status='active' and m.role in ('owner','admin')
  ));
commit;
