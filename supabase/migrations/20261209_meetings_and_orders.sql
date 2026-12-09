begin;

alter table public.organization_modules drop constraint organization_modules_module_key_check,
 add constraint organization_modules_module_key_check check (module_key in
 ('members','dues','finance','attendance','schedule','notices','photos','resources','meals','tournament','offerings','polls','tasks','event_expenses','golf','running','riding','meetings','group_orders'));

alter table public.organization_tasks add constraint organization_tasks_org_id_key unique (organization_id,id);

create table public.organization_meetings (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 120),
 meeting_date date not null,
 agenda text not null check (char_length(agenda) between 1 and 4000),
 decisions text not null default '' check (char_length(decisions)<=4000),
 follow_up text not null default '' check (char_length(follow_up)<=4000),
 poll_id uuid,
 task_id uuid,
 revision integer not null default 1 check (revision>0),
 created_by uuid not null references auth.users(id),
 foreign key (organization_id,poll_id)
  references public.organization_polls(organization_id,id) on delete set null (poll_id),
 foreign key (organization_id,task_id)
  references public.organization_tasks(organization_id,id) on delete set null (task_id)
);
create index organization_meetings_list_idx on public.organization_meetings(organization_id,meeting_date desc,id);

create table public.organization_group_orders (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 120),
 description text not null default '' check (char_length(description)<=2000),
 options text[] not null check (cardinality(options) between 1 and 20 and array_position(options,null) is null),
 deadline date not null,
 closed boolean not null default false,
 created_by uuid not null references auth.users(id),
 unique (organization_id,id)
);
create index organization_group_orders_list_idx on public.organization_group_orders(organization_id,deadline desc,id);

create table public.organization_group_order_items (
 organization_id uuid not null,
 order_id uuid not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 option_index smallint not null check (option_index between 0 and 19),
 quantity smallint not null check (quantity between 1 and 99),
 primary key (organization_id,order_id,user_id,option_index),
 foreign key (organization_id,order_id) references public.organization_group_orders(organization_id,id) on delete cascade
);
create index organization_group_order_items_user_idx on public.organization_group_order_items(user_id,organization_id);

alter table public.organization_meetings enable row level security;
alter table public.organization_group_orders enable row level security;
alter table public.organization_group_order_items enable row level security;

revoke all on public.organization_meetings,public.organization_group_orders,public.organization_group_order_items from anon,authenticated;
grant select,insert on public.organization_meetings,public.organization_group_orders to authenticated;
grant update(title,meeting_date,agenda,decisions,follow_up,poll_id,task_id,revision) on public.organization_meetings to authenticated;
grant update(closed) on public.organization_group_orders to authenticated;
grant select,insert,update,delete on public.organization_group_order_items to authenticated;

create policy meetings_read on public.organization_meetings for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy meetings_insert on public.organization_meetings for insert to authenticated
 with check (created_by=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin']));
create policy meetings_update on public.organization_meetings for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));

create policy group_orders_read on public.organization_group_orders for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin','manager','member']));
create policy group_orders_insert on public.organization_group_orders for insert to authenticated
 with check (created_by=(select auth.uid()) and private.has_org_role(organization_id,array['owner','admin']));
create policy group_orders_close on public.organization_group_orders for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));

create policy group_order_items_read on public.organization_group_order_items for select to authenticated
 using (private.has_org_role(organization_id,array['owner','admin'])
  or (user_id=(select auth.uid()) and private.has_org_role(organization_id,array['manager','member'])));

create policy group_order_items_write on public.organization_group_order_items for all to authenticated
 using (user_id=(select auth.uid()) and exists (
  select 1 from public.organization_group_orders o
   where o.organization_id=organization_group_order_items.organization_id and o.id=order_id
    and not o.closed and o.deadline>=(statement_timestamp() at time zone 'Asia/Seoul')::date
 ))
 with check (user_id=(select auth.uid()) and exists (
  select 1 from public.organization_group_orders o
   where o.organization_id=organization_group_order_items.organization_id and o.id=order_id
    and not o.closed and o.deadline>=(statement_timestamp() at time zone 'Asia/Seoul')::date
    and organization_group_order_items.option_index<cardinality(o.options)
 ));

commit;
