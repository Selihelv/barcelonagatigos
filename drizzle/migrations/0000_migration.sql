
create type public.app_role as enum ('admin', 'volunteer');
create type public.shift_status as enum ('scheduled', 'needs_replacement', 'covered', 'cancelled');
create type public.incident_category as enum ('sick_injured', 'food_water', 'infrastructure', 'material', 'behavior', 'other');
create type public.incident_priority as enum ('normal', 'important', 'urgent');
create type public.incident_status as enum ('pending', 'in_review', 'resolved');

create table public.profiles (
  id uuid primary key,
  name text not null default '',
  email text,
  phone text,
  bio text,
  usual_shift text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create table public.colonies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.colonies to authenticated;
grant all on public.colonies to service_role;
alter table public.colonies enable row level security;

create table public.user_colonies (
  user_id uuid not null references public.profiles(id) on delete cascade,
  colony_id uuid not null references public.colonies(id) on delete cascade,
  primary key (user_id, colony_id)
);
grant select, insert, delete on public.user_colonies to authenticated;
grant all on public.user_colonies to service_role;
alter table public.user_colonies enable row level security;

create or replace function public.is_member(_colony_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(auth.uid(), 'admin') or exists (
    select 1 from public.user_colonies uc join public.profiles p on p.id = uc.user_id
    where uc.user_id = auth.uid() and uc.colony_id = _colony_id and p.active
  )
$$;

create or replace function public.shares_colony(_other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_colonies a join public.user_colonies b on a.colony_id = b.colony_id
    where a.user_id = auth.uid() and b.user_id = _other
  )
$$;

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  colony_id uuid not null references public.colonies(id) on delete cascade,
  volunteer_id uuid references public.profiles(id) on delete set null,
  date date not null,
  start_time time not null,
  end_time time not null,
  status public.shift_status not null default 'scheduled',
  original_volunteer_id uuid references public.profiles(id) on delete set null,
  replacement_volunteer_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.shifts (colony_id, date);
grant select, insert, update, delete on public.shifts to authenticated;
grant all on public.shifts to service_role;
alter table public.shifts enable row level security;

create table public.shift_changes (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references public.shifts(id) on delete cascade,
  colony_id uuid not null references public.colonies(id) on delete cascade,
  action text not null,
  original_volunteer_id uuid references public.profiles(id) on delete set null,
  replacement_volunteer_id uuid references public.profiles(id) on delete set null,
  changed_by uuid,
  changed_at timestamptz not null default now()
);
grant select on public.shift_changes to authenticated;
grant all on public.shift_changes to service_role;
alter table public.shift_changes enable row level security;

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  colony_id uuid not null references public.colonies(id) on delete cascade,
  name text not null,
  description text,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.tasks to authenticated;
grant all on public.tasks to service_role;
alter table public.tasks enable row level security;

create table public.daily_tasks (
  id uuid primary key default gen_random_uuid(),
  colony_id uuid not null references public.colonies(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  date date not null,
  completed boolean not null default false,
  completed_by uuid references public.profiles(id) on delete set null,
  completed_at timestamptz,
  unique (task_id, date)
);
grant select, insert, update on public.daily_tasks to authenticated;
grant all on public.daily_tasks to service_role;
alter table public.daily_tasks enable row level security;

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  colony_id uuid not null references public.colonies(id) on delete cascade,
  title text not null,
  description text,
  category public.incident_category not null default 'other',
  priority public.incident_priority not null default 'normal',
  status public.incident_status not null default 'pending',
  reported_by uuid references public.profiles(id) on delete set null,
  assigned_to uuid references public.profiles(id) on delete set null,
  photo_url text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
grant select, insert, update, delete on public.incidents to authenticated;
grant all on public.incidents to service_role;
alter table public.incidents enable row level security;

create policy "profiles read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_role(auth.uid(),'admin') or public.shares_colony(id));
create policy "profiles self update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles admin update" on public.profiles for update to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create or replace function public.protect_profile_active()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.active is distinct from old.active and auth.uid() is not null and not public.has_role(auth.uid(),'admin') then
    raise exception 'No puedes cambiar el estado de la cuenta';
  end if;
  return new;
end $$;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_active();

create policy "roles read" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

create policy "colonies read" on public.colonies for select to authenticated using (public.is_member(id));
create policy "colonies admin all" on public.colonies for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create policy "uc read" on public.user_colonies for select to authenticated using (public.is_member(colony_id));
create policy "uc admin write" on public.user_colonies for insert to authenticated with check (public.has_role(auth.uid(),'admin'));
create policy "uc admin delete" on public.user_colonies for delete to authenticated using (public.has_role(auth.uid(),'admin'));

create policy "shifts read" on public.shifts for select to authenticated using (public.is_member(colony_id));
create policy "shifts admin all" on public.shifts for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create policy "changes read" on public.shift_changes for select to authenticated using (public.is_member(colony_id));

create policy "tasks read" on public.tasks for select to authenticated using (public.is_member(colony_id));
create policy "tasks admin all" on public.tasks for all to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create policy "daily read" on public.daily_tasks for select to authenticated using (public.is_member(colony_id));
create policy "daily insert" on public.daily_tasks for insert to authenticated
  with check (public.is_member(colony_id) and exists (select 1 from public.tasks t where t.id = task_id and t.colony_id = daily_tasks.colony_id));
create policy "daily update" on public.daily_tasks for update to authenticated
  using (public.is_member(colony_id)) with check (public.is_member(colony_id));

create policy "incidents read" on public.incidents for select to authenticated using (public.is_member(colony_id));
create policy "incidents insert" on public.incidents for insert to authenticated
  with check (public.is_member(colony_id) and reported_by = auth.uid());
create policy "incidents admin update" on public.incidents for update to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "incidents admin delete" on public.incidents for delete to authenticated
  using (public.has_role(auth.uid(),'admin'));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), new.email);
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'volunteer');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.request_replacement(_shift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = _shift_id for update;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if s.volunteer_id is distinct from auth.uid() then raise exception 'Solo puedes liberar tus propios turnos'; end if;
  if s.status not in ('scheduled','covered') then raise exception 'Este turno no se puede liberar'; end if;
  update public.shifts set status = 'needs_replacement',
    original_volunteer_id = coalesce(original_volunteer_id, volunteer_id)
  where id = _shift_id;
  insert into public.shift_changes (shift_id, colony_id, action, original_volunteer_id, changed_by)
  values (_shift_id, s.colony_id, 'needs_replacement', s.volunteer_id, auth.uid());
end $$;

create or replace function public.cover_shift(_shift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = _shift_id for update;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if not exists (select 1 from public.user_colonies uc join public.profiles p on p.id = uc.user_id
    where uc.user_id = auth.uid() and uc.colony_id = s.colony_id and p.active) then
    raise exception 'No perteneces a esta colonia';
  end if;
  if s.status <> 'needs_replacement' then raise exception 'Este turno ya no necesita sustituto'; end if;
  if s.volunteer_id = auth.uid() then raise exception 'No puedes cubrir tu propio turno'; end if;
  update public.shifts set status = 'covered', volunteer_id = auth.uid(), replacement_volunteer_id = auth.uid()
  where id = _shift_id;
  insert into public.shift_changes (shift_id, colony_id, action, original_volunteer_id, replacement_volunteer_id, changed_by)
  values (_shift_id, s.colony_id, 'covered', s.original_volunteer_id, auth.uid(), auth.uid());
end $$;

revoke execute on function public.request_replacement(uuid) from anon, public;
revoke execute on function public.cover_shift(uuid) from anon, public;
grant execute on function public.request_replacement(uuid) to authenticated;
grant execute on function public.cover_shift(uuid) to authenticated;

create or replace function public.log_shift_admin_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.shift_changes (shift_id, colony_id, action, original_volunteer_id, changed_by)
    values (new.id, new.colony_id, 'created', new.volunteer_id, auth.uid());
  elsif tg_op = 'UPDATE' then
    if new.status <> old.status and new.status in ('needs_replacement','covered') then
      return new; -- logged by RPC
    end if;
    if new.volunteer_id is distinct from old.volunteer_id
       or (new.status = 'cancelled' and old.status <> 'cancelled')
       or new.date <> old.date or new.start_time <> old.start_time or new.end_time <> old.end_time then
      insert into public.shift_changes (shift_id, colony_id, action, original_volunteer_id, replacement_volunteer_id, changed_by)
      values (new.id, new.colony_id, case when new.status='cancelled' then 'cancelled' else 'edited' end, old.volunteer_id, new.volunteer_id, auth.uid());
    end if;
  end if;
  return new;
end $$;
create trigger shifts_log after insert or update on public.shifts
  for each row execute function public.log_shift_admin_change();

with c as (
  insert into public.colonies (name, description) values
  ('Colonia Gràcia', 'Plaça del Sol y alrededores'),
  ('Colonia Sants', 'Jardines junto a la estación')
  returning id
)
insert into public.tasks (colony_id, name, sort_order)
select c.id, t.name, t.ord from c cross join (values
  ('Poner comida',1),('Cambiar agua',2),('Limpiar comederos',3),('Revisar refugios',4),('Comprobar estado de los gatos',5)
) as t(name, ord);

create policy "incident photos upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'incident-photos' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "incident photos read" on storage.objects for select to authenticated
  using (bucket_id = 'incident-photos' and public.is_member(((storage.foldername(name))[1])::uuid));
