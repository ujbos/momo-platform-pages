begin;
create function private.organization_member_nicknames(p_org uuid)
returns table(user_id uuid,nickname text)
language sql stable security definer set search_path=''
as $$
 select m.user_id,btrim(u.raw_user_meta_data->>'nickname')
 from public.organization_memberships m
 join auth.users u on u.id=m.user_id
 where m.organization_id=p_org
   and private.has_org_role(p_org,array['owner','admin','manager','member'])
   and (m.status='active' or private.has_org_role(p_org,array['owner','admin']))
   and jsonb_typeof(u.raw_user_meta_data->'nickname')='string'
   and char_length(btrim(u.raw_user_meta_data->>'nickname')) between 2 and 24
   and (u.raw_user_meta_data->>'nickname') !~ '[@[:cntrl:]]';
$$;
revoke all on function private.organization_member_nicknames(uuid) from public,anon,authenticated;
grant execute on function private.organization_member_nicknames(uuid) to authenticated;

create function public.organization_member_nicknames(p_org uuid)
returns table(user_id uuid,nickname text)
language sql stable security invoker set search_path=''
as $$ select * from private.organization_member_nicknames(p_org); $$;
revoke all on function public.organization_member_nicknames(uuid) from public,anon,authenticated;
grant execute on function public.organization_member_nicknames(uuid) to authenticated;
commit;
