alter table public.profiles add column if not exists removed boolean not null default false;
update public.profiles p set removed = true, name = 'Usuario suprimido'
where p.deleted_at is not null and not exists (
  select 1 from public.profiles o where o.id <> p.id and o.deleted_at is null and o.name = p.name);
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(), 'admin')
    or (not removed and (public.shares_colony(id) or deleted_at is not null)));