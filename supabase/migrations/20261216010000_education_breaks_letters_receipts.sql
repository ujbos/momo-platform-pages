create table public.education_breaks(
 id uuid primary key default gen_random_uuid(), organization_id uuid not null,class_id uuid not null,
 lesson_date date not null,status text not null check(status in ('closed','restored')),
 unique(organization_id,class_id,lesson_date),
 foreign key(organization_id,class_id) references public.education_classes(organization_id,id) on delete cascade);
create table public.education_letters(
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,student_id uuid not null,
 title text not null check(length(trim(title)) between 1 and 120),
 content text not null check(length(trim(content)) between 1 and 3000),created_at timestamptz not null default now(),
 foreign key(organization_id,student_id) references public.education_students(organization_id,id) on delete cascade);
create table public.education_receipts(
 id uuid primary key default gen_random_uuid(),letter_id uuid not null references public.education_letters on delete cascade,
 reader uuid not null default auth.uid() references auth.users on delete cascade,
 read_at timestamptz not null default now(), unique(letter_id,reader));
alter table public.education_breaks enable row level security;
alter table public.education_letters enable row level security;
alter table public.education_receipts enable row level security;
revoke all on public.education_breaks,public.education_letters,public.education_receipts from public,anon,authenticated;
grant select,insert on public.education_breaks to authenticated;
grant update(organization_id,class_id,lesson_date,status) on public.education_breaks to authenticated;
grant select,insert(organization_id,student_id,title,content) on public.education_letters to authenticated;
grant select,insert(letter_id) on public.education_receipts to authenticated;
create policy manage_breaks on public.education_breaks for all to authenticated using(private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_courses'));
create policy see_breaks on public.education_breaks for select to authenticated using(exists(select from public.education_classes c where c.organization_id=education_breaks.organization_id and c.id=education_breaks.class_id));
create policy send_letter on public.education_letters for insert to authenticated with check(private.has_org_role(organization_id,array['owner','admin']) and private.edu_enabled(organization_id,'edu_students'));
create policy see_letter on public.education_letters for select to authenticated using(private.has_org_role(organization_id,array['owner','admin']) or
 (private.edu_enabled(organization_id,'edu_portal') and private.edu_enabled(organization_id,'edu_students') and exists(select from public.education_guardian_links g where g.guardian_user_id=auth.uid() and g.organization_id=education_letters.organization_id and g.student_id=education_letters.student_id and g.status='approved' and g.requested_at<=education_letters.created_at)));
create policy acknowledge on public.education_receipts for insert to authenticated with check(reader=auth.uid() and exists(select from public.education_letters l join public.education_guardian_links g using(organization_id,student_id) where l.id=letter_id and g.guardian_user_id=auth.uid() and g.status='approved'));
create policy see_receipt on public.education_receipts for select to authenticated using(exists(select from public.education_letters l where l.id=letter_id and (reader=auth.uid() or private.has_org_role(l.organization_id,array['owner','admin']))));
create index education_letter_student on public.education_letters(organization_id,student_id,created_at);
