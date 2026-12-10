alter table public.organization_fishing_trips add column point_id uuid references public.organization_fishing_points(id) on delete set null;
create index fishing_trips_point_idx on public.organization_fishing_trips(point_id);
grant insert(point_id),update(point_id) on public.organization_fishing_trips to authenticated;
create policy fishing_trip_shared_point on public.organization_fishing_trips as restrictive for all to authenticated
 using(true) with check(point_id is null or exists(select 1 from public.organization_fishing_points p
 where p.id=point_id and p.organization_id=organization_fishing_trips.organization_id and p.shared));