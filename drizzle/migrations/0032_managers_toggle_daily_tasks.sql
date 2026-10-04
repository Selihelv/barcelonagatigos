drop policy if exists "daily insert" on public.daily_tasks;
drop policy if exists "daily update" on public.daily_tasks;
create policy "daily insert" on public.daily_tasks for insert to authenticated
  with check ((public.is_on_shift_today(colony_id) or public.is_manager()) and exists (select 1 from public.tasks t where t.id = daily_tasks.task_id and t.colony_id = daily_tasks.colony_id));
create policy "daily update" on public.daily_tasks for update to authenticated
  using (public.is_on_shift_today(colony_id) or public.is_manager()) with check (public.is_on_shift_today(colony_id) or public.is_manager());