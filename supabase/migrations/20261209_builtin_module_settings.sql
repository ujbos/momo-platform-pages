begin;
grant insert (organization_id,module_key,enabled,settings,updated_at),
 update (organization_id,module_key,enabled,settings,updated_at)
 on public.organization_modules to authenticated;

create policy admins_insert_org_modules on public.organization_modules
 for insert to authenticated
 with check (private.has_org_role(organization_id,array['owner','admin']));

create policy admins_update_org_modules on public.organization_modules
 for update to authenticated
 using (private.has_org_role(organization_id,array['owner','admin']))
 with check (private.has_org_role(organization_id,array['owner','admin']));

commit;
