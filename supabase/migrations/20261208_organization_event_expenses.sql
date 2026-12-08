begin;

alter table public.organization_modules
  drop constraint organization_modules_module_key_check,
  add constraint organization_modules_module_key_check check (
    module_key in ('members','dues','finance','attendance','schedule','notices','photos',
      'resources','meals','tournament','offerings','polls','tasks','event_expenses')
  );

create table public.organization_event_expenses (
  id uuid primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  event_date date not null,
  total_amount integer not null check (total_amount between 1 and 1000000000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (organization_id,id)
);

create table public.organization_event_expense_shares (
  organization_id uuid not null,
  expense_id uuid not null,
  user_id uuid not null references auth.users(id),
  participant_order smallint not null check (participant_order between 1 and 500),
  amount integer not null check (amount>0),
  paid boolean not null default false,
  paid_at timestamptz,
  primary key (organization_id,expense_id,user_id),
  unique (organization_id,expense_id,participant_order),
  foreign key (organization_id,expense_id)
   references public.organization_event_expenses(organization_id,id) on delete cascade
);

create index organization_event_expense_list_idx
  on public.organization_event_expenses(organization_id,event_date desc,id);
create index organization_event_expense_user_idx
  on public.organization_event_expense_shares(user_id,organization_id);

alter table public.organization_event_expenses enable row level security;
alter table public.organization_event_expense_shares enable row level security;
revoke all on public.organization_event_expenses,public.organization_event_expense_shares from anon,authenticated;
grant select on public.organization_event_expenses,public.organization_event_expense_shares to authenticated;
grant update(paid) on public.organization_event_expense_shares to authenticated;

create policy event_expenses_read on public.organization_event_expenses
  for select to authenticated
  using (
    private.has_org_role(organization_id,array['owner','admin'])
    or exists (
      select 1 from public.organization_event_expense_shares share
      where share.organization_id=organization_event_expenses.organization_id
        and share.expense_id=organization_event_expenses.id
        and share.user_id=(select auth.uid())
    )
  );

create policy event_expense_shares_read on public.organization_event_expense_shares
  for select to authenticated
  using (
    private.has_org_role(organization_id,array['owner','admin'])
    or (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member']))
  );

create policy event_expense_confirm_payment on public.organization_event_expense_shares
  for update to authenticated
  using (private.has_org_role(organization_id,array['owner','admin']))
  with check (private.has_org_role(organization_id,array['owner','admin']));

create function private.set_event_expense_paid_at()
returns trigger
language plpgsql
set search_path=''
as $$
begin
  if old.paid is distinct from new.paid then
    new.paid_at := case when new.paid then statement_timestamp() else null end;
  end if;
  return new;
end;
$$;

revoke all on function private.set_event_expense_paid_at() from public,anon,authenticated;
create trigger event_expense_share_payment_time before update of paid
  on public.organization_event_expense_shares for each row
  execute function private.set_event_expense_paid_at();

-- The public RPC calls a private implementation so recipients cannot alter split amounts
-- or create individual share rows through the data API.
create function private.create_event_expense(
  p_id uuid, p_org uuid, p_title text, p_date date, p_total integer, p_participants uuid[]
)
returns uuid
language plpgsql
security definer
set search_path=''
as $$
declare
  actor uuid := (select auth.uid());
  n integer := cardinality(p_participants);
begin
  if actor is null or not private.has_org_role(p_org,array['owner','admin']) then
    raise exception 'Event expense administrator required' using errcode='42501';
  end if;
  if p_id is null or p_date is null or p_title is null or char_length(btrim(p_title)) not between 1 and 120
    or p_total is null or p_total not between 1 and 1000000000 or n is null or n not between 1 and 500
    or p_total<n or (select count(distinct id) from unnest(p_participants) as person(id))<>n then
    raise exception 'Invalid event expense details' using errcode='22023';
  end if;

  if exists (select 1 from public.organization_event_expenses e where e.id=p_id) then
    if exists (
      select 1 from public.organization_event_expenses e
      where e.id=p_id and e.organization_id=p_org and e.created_by=actor and e.title=btrim(p_title)
        and e.event_date=p_date and e.total_amount=p_total
    ) and p_participants=(
      select array_agg(s.user_id order by s.participant_order) from public.organization_event_expense_shares s
      where s.organization_id=p_org and s.expense_id=p_id
    ) then
      return p_id;
    end if;
    raise exception 'An expense with this request ID already exists' using errcode='23505';
  end if;

  if (select count(*) from public.organization_memberships m
    where m.organization_id=p_org and m.status='active' and m.user_id=any(p_participants))<>n then
    raise exception 'All participants must be active members of this organization' using errcode='23514';
  end if;

  insert into public.organization_event_expenses(id,organization_id,title,event_date,total_amount,created_by)
  values(p_id,p_org,btrim(p_title),p_date,p_total,actor);
  insert into public.organization_event_expense_shares(organization_id,expense_id,user_id,participant_order,amount)
  select p_org,p_id,person.id,person.position::smallint,
    p_total/n+case when person.position<=p_total%n then 1 else 0 end
  from unnest(p_participants) with ordinality as person(id,position);
  return p_id;
end;
$$;

revoke all on function private.create_event_expense(uuid,uuid,text,date,integer,uuid[]) from public,anon,authenticated;
grant execute on function private.create_event_expense(uuid,uuid,text,date,integer,uuid[]) to authenticated;

create function public.create_event_expense(
  p_id uuid, p_org uuid, p_title text, p_date date, p_total integer, p_participants uuid[]
)
returns uuid
language sql
security invoker
set search_path=''
as $$
  select private.create_event_expense(p_id,p_org,p_title,p_date,p_total,p_participants);
$$;

revoke all on function public.create_event_expense(uuid,uuid,text,date,integer,uuid[]) from public,anon,authenticated;
grant execute on function public.create_event_expense(uuid,uuid,text,date,integer,uuid[]) to authenticated;

commit;
