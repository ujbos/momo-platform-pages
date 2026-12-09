alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check check (module_key in
 ('members','dues','finance','attendance','schedule','notices','photos','resources','meals',
  'tournament','offerings','polls','tasks','event_expenses','golf','running','riding',
  'meetings','group_orders','duty_roster','volunteer_hours','study','welcome_guide',
  'member_care','resource_booking','subgroups','activity_handover','scripture'));

create table public.organization_scripture_progress (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 passage text not null check (passage ~ '^(bible:[A-Z0-9]{3}:[1-9][0-9]{0,2}|buddhist:(HEART:1|DHP:([1-9]|1[0-9]|2[0-6])))$'),
 bookmarked boolean not null default false,
 completed boolean not null default false,
 note text not null default '' check (char_length(note)<=3000),
 updated_at timestamptz not null default now(),
 primary key(organization_id,user_id,passage)
);
create index scripture_progress_user_idx on public.organization_scripture_progress(user_id);
create index scripture_progress_recent_idx on public.organization_scripture_progress(organization_id,user_id,updated_at desc,passage);

create table public.organization_scripture_posts (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid references auth.users(id) on delete set null,
 kind text not null check (kind in ('study','prayer','vow')),
 title text not null check (char_length(btrim(title)) between 1 and 100),
 body text not null check (char_length(btrim(body)) between 1 and 2000),
 meeting_date date,
 passage text check (passage ~ '^(bible:[A-Z0-9]{3}:[1-9][0-9]{0,2}|buddhist:(HEART:1|DHP:([1-9]|1[0-9]|2[0-6])))$'),
 created_at timestamptz not null default now(),
 check (kind='study' or (meeting_date is null and passage is null))
);
create index scripture_posts_org_date_idx on public.organization_scripture_posts(organization_id,created_at desc,id);
create index scripture_posts_user_idx on public.organization_scripture_posts(user_id);

alter table public.organization_scripture_progress enable row level security;
alter table public.organization_scripture_posts enable row level security;
revoke all on public.organization_scripture_progress,public.organization_scripture_posts from anon,authenticated;
grant select,insert,delete on public.organization_scripture_progress,public.organization_scripture_posts to authenticated;
grant update(bookmarked,completed,note,updated_at) on public.organization_scripture_progress to authenticated;
grant update(title,body,meeting_date,passage) on public.organization_scripture_posts to authenticated;

create policy scripture_progress_read on public.organization_scripture_progress for select to authenticated
 using (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy scripture_progress_create on public.organization_scripture_progress for insert to authenticated
 with check (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy scripture_progress_update on public.organization_scripture_progress for update to authenticated
 using (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']))
 with check (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy scripture_progress_remove on public.organization_scripture_progress for delete to authenticated
 using (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member']));

create policy scripture_posts_read on public.organization_scripture_posts for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy scripture_posts_create on public.organization_scripture_posts for insert to authenticated
 with check (user_id=(select auth.uid()) and case when kind='study'
  then private.has_org_role(organization_id,array['owner','admin'])
  else private.has_org_role(organization_id,array['owner','admin','manager','member']) end);
create policy scripture_posts_update on public.organization_scripture_posts for update to authenticated
 using ((kind='study' and private.has_org_role(organization_id,array['owner','admin']))
  or (kind<>'study' and user_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member'])))
 with check ((kind='study' and private.has_org_role(organization_id,array['owner','admin']))
  or (kind<>'study' and user_id=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin','manager','member'])));
create policy scripture_posts_remove on public.organization_scripture_posts for delete to authenticated
 using (private.has_org_role(organization_id,array['owner','admin'])
  or (kind<>'study' and user_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member'])));
