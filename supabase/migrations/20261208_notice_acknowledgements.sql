begin;

alter table public.organization_notices
  add column acknowledgement_required boolean not null default false,
  add column acknowledgement_version integer not null default 1 check (acknowledgement_version >= 1),
  add constraint organization_notices_org_id_key unique (organization_id,id);

create function private.set_notice_acknowledgement_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op='INSERT' then
    new.acknowledgement_version := 1;
  else
    new.acknowledgement_version := old.acknowledgement_version;
    if new.acknowledgement_required and (
      not old.acknowledgement_required or new.title is distinct from old.title
      or new.content is distinct from old.content
    ) then
      new.acknowledgement_version := old.acknowledgement_version+1;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.set_notice_acknowledgement_version() from public,anon,authenticated;
create trigger organization_notices_acknowledgement_version
  before insert or update on public.organization_notices
  for each row execute function private.set_notice_acknowledgement_version();

create table public.organization_notice_acknowledgements (
  organization_id uuid not null,
  notice_id uuid not null,
  acknowledgement_version integer not null check (acknowledgement_version >= 1),
  user_id uuid not null references auth.users(id) on delete cascade,
  confirmed_at timestamptz not null default now(),
  primary key (organization_id,notice_id,acknowledgement_version,user_id),
  foreign key (organization_id,notice_id)
    references public.organization_notices(organization_id,id) on delete cascade
);

create index organization_notice_acknowledgements_user_idx
  on public.organization_notice_acknowledgements(user_id,organization_id);

alter table public.organization_notice_acknowledgements enable row level security;
revoke all on public.organization_notice_acknowledgements from anon,authenticated;
grant select on public.organization_notice_acknowledgements to authenticated;
grant insert (organization_id,notice_id,acknowledgement_version,user_id)
  on public.organization_notice_acknowledgements to authenticated;

create policy notice_acknowledgements_read on public.organization_notice_acknowledgements
  for select to authenticated
  using (
    private.has_org_role(organization_id,array['owner','admin'])
    or (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member']))
  );

create policy notice_acknowledgements_confirm on public.organization_notice_acknowledgements
  for insert to authenticated
  with check (
    user_id=(select auth.uid()) and exists (
      select 1 from public.organization_notices n
      where n.organization_id=organization_notice_acknowledgements.organization_id
        and n.id=organization_notice_acknowledgements.notice_id
        and n.acknowledgement_required
        and n.acknowledgement_version=organization_notice_acknowledgements.acknowledgement_version
    )
  );

commit;
