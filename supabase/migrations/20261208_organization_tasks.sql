begin;

alter table public.organization_modules
  drop constraint organization_modules_module_key_check,
  add constraint organization_modules_module_key_check check (
    module_key in ('members','dues','finance','attendance','schedule','notices',
      'photos','resources','meals','tournament','offerings','polls','tasks')
  );

create table public.organization_tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  due_date date,
  schedule_id uuid,
  assignee_user_id uuid,
  assignee_name text,
  completed boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (organization_id,schedule_id)
    references public.organization_schedules(organization_id,id) on delete set null (schedule_id),
  foreign key (organization_id,assignee_user_id)
    references public.organization_memberships(organization_id,user_id) on delete set null (assignee_user_id)
);

create index organization_tasks_list_idx on public.organization_tasks(organization_id,created_at desc);
create index organization_tasks_schedule_idx on public.organization_tasks(organization_id,schedule_id);
create index organization_tasks_assignee_idx on public.organization_tasks(organization_id,assignee_user_id);

alter table public.organization_tasks enable row level security;
revoke all on public.organization_tasks from anon,authenticated;
grant select,insert on public.organization_tasks to authenticated;
grant update(title,due_date,schedule_id,assignee_user_id,completed) on public.organization_tasks to authenticated;

create policy tasks_read_members on public.organization_tasks for select to authenticated
using (private.has_org_role(organization_id,array['owner','admin','manager','member']));

create policy tasks_create_admins on public.organization_tasks for insert to authenticated
with check (created_by=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin']));

create policy tasks_update_allowed on public.organization_tasks for update to authenticated
using (
  private.has_org_role(organization_id,array['owner','admin'])
  or (private.has_org_role(organization_id,array['manager','member'])
    and not completed and (assignee_user_id is null or assignee_user_id=(select auth.uid())))
)
with check (
  private.has_org_role(organization_id,array['owner','admin'])
  or (private.has_org_role(organization_id,array['manager','member']) and assignee_user_id=(select auth.uid()))
);

create function private.apply_organization_task_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op='UPDATE' and pg_trigger_depth()=1 and (select auth.uid()) is not null
    and not private.has_org_role(old.organization_id,array['owner','admin']) then
    if new.title is distinct from old.title or new.due_date is distinct from old.due_date
      or new.schedule_id is distinct from old.schedule_id or old.completed
      or not coalesce((
        (old.assignee_user_id is null and new.assignee_user_id=(select auth.uid()) and not new.completed)
        or (old.assignee_user_id=(select auth.uid()) and new.assignee_user_id=old.assignee_user_id and new.completed)
      ),false) then
      raise exception 'Only self-assignment and completion are allowed' using errcode='42501';
    end if;
  end if;

  if tg_op='UPDATE' and new.assignee_user_id is not distinct from old.assignee_user_id then
    new.assignee_name := old.assignee_name;
    return new;
  end if;
  if new.assignee_user_id is null then
    new.assignee_name := null;
    return new;
  end if;
  if not exists (
    select 1 from public.organization_memberships m where m.organization_id=new.organization_id
      and m.user_id=new.assignee_user_id and m.status='active'
  ) then
    raise exception 'The assignee must be an active member' using errcode='23514';
  end if;
  select coalesce(
    (select nullif(btrim(p.full_name),'') from public.organization_people p
     where p.organization_id=new.organization_id and p.linked_user_id=new.assignee_user_id
     order by p.is_active desc,p.id limit 1),
    nullif(btrim(u.raw_user_meta_data->>'full_name'),''),
    nullif(btrim(u.raw_user_meta_data->>'name'),''),
    nullif(btrim(u.raw_user_meta_data->>'display_name'),''),
    '모임 회원'
  ) into new.assignee_name from auth.users u where u.id=new.assignee_user_id;
  new.assignee_name := left(new.assignee_name,120);
  return new;
end;
$$;

revoke all on function private.apply_organization_task_change() from public,anon,authenticated;
create trigger organization_tasks_before_write
  before insert or update on public.organization_tasks
  for each row execute function private.apply_organization_task_change();

commit;
