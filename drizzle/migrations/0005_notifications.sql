create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  colony_id uuid references public.colonies(id) on delete cascade,
  shift_id uuid references public.shifts(id) on delete set null,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);
grant select, update on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "notif own read" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "notif own update" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.notify_shift_covered()
returns trigger language plpgsql security definer set search_path = public as $$
declare who text; d date;
begin
  if new.action <> 'covered' or new.original_volunteer_id is null then return new; end if;
  select name into who from public.profiles where id = new.replacement_volunteer_id;
  select date into d from public.shifts where id = new.shift_id;
  insert into public.notifications (user_id, colony_id, shift_id, title, body)
  values (new.original_volunteer_id, new.colony_id, new.shift_id,
    coalesce(nullif(who,''),'Alguien') || ' cubre tu turno',
    'Sustitución confirmada para el ' || to_char(d, 'DD/MM/YYYY') || '. ¡Ya no tienes que ir ese día!');
  return new;
end $$;
create trigger shift_changes_notify after insert on public.shift_changes
for each row execute function public.notify_shift_covered();