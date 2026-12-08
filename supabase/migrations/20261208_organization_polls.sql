begin;

alter table public.organization_modules
  drop constraint organization_modules_module_key_check,
  add constraint organization_modules_module_key_check check (
    module_key in ('members','dues','finance','attendance','schedule','notices',
      'photos','resources','meals','tournament','offerings','polls')
  );

insert into public.organization_modules (organization_id,module_key,enabled)
select organization_id,'polls',true
from public.organization_modules where module_key='schedule' and enabled
on conflict (organization_id,module_key) do nothing;

create table public.organization_polls (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  question text not null check (char_length(btrim(question)) between 1 and 160),
  kind text not null check (kind in ('choice','text')),
  choices text[] not null default '{}',
  deadline date not null,
  closed boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  check ((kind='choice' and cardinality(choices) between 2 and 10)
      or (kind='text' and cardinality(choices)=0))
);

create table public.organization_poll_responses (
  organization_id uuid not null,
  poll_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  choice_index int,
  answer text,
  updated_at timestamptz not null default now(),
  primary key (organization_id,poll_id,user_id),
  foreign key (organization_id,poll_id)
    references public.organization_polls(organization_id,id) on delete cascade,
  check ((answer is null and choice_index is not null and choice_index between 0 and 9)
     or (choice_index is null and answer is not null and char_length(btrim(answer)) between 1 and 500))
);

create index organization_poll_responses_user_idx on public.organization_poll_responses(user_id);
create index organization_polls_list_idx on public.organization_polls(organization_id,created_at desc);

alter table public.organization_polls enable row level security;
alter table public.organization_poll_responses enable row level security;

revoke all on public.organization_polls,public.organization_poll_responses from anon,authenticated;
grant select,insert on public.organization_polls to authenticated;
grant update(closed) on public.organization_polls to authenticated;
grant select,insert,update on public.organization_poll_responses to authenticated;

create policy polls_read_members on public.organization_polls for select to authenticated
using (private.has_org_role(organization_id,array['owner','admin','manager','member']));

create policy polls_create_admins on public.organization_polls for insert to authenticated
with check (created_by=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin']));

create policy polls_close_admins on public.organization_polls for update to authenticated
using (private.has_org_role(organization_id,array['owner','admin']))
with check (private.has_org_role(organization_id,array['owner','admin']));

create policy poll_responses_read on public.organization_poll_responses for select to authenticated
using (private.has_org_role(organization_id,array['owner','admin'])
  or (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member'])));

create policy poll_responses_insert on public.organization_poll_responses for insert to authenticated
with check (
  user_id=(select auth.uid()) and exists (
    select 1 from public.organization_polls p
    where p.id=poll_id and p.organization_id=organization_poll_responses.organization_id
      and not p.closed and p.deadline >= (statement_timestamp() at time zone 'Asia/Seoul')::date
      and ((p.kind='choice' and choice_index < cardinality(p.choices)) or (p.kind='text' and answer is not null))
  )
);

create policy poll_responses_update on public.organization_poll_responses for update to authenticated
using (user_id=(select auth.uid()))
with check (
  user_id=(select auth.uid()) and exists (
    select 1 from public.organization_polls p
    where p.id=poll_id and p.organization_id=organization_poll_responses.organization_id
      and not p.closed and p.deadline >= (statement_timestamp() at time zone 'Asia/Seoul')::date
      and ((p.kind='choice' and choice_index < cardinality(p.choices)) or (p.kind='text' and answer is not null))
  )
);

commit;
