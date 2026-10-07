<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Colony scoping is enforced by RLS via `public.is_member(colony_id)`; every colony-owned table carries `colony_id` so data never mixes.
- Roles live in `user_roles` (checked with `has_role`); the first signed-up user becomes admin automatically.
- Shift substitutions go through the `request_replacement` / `cover_shift` RPCs so original volunteer and history are preserved in `shift_changes`.
- Admin-only auth operations (create user, change role) run in `src/lib/admin.functions.ts` server functions after an admin check.
- Selected colony is stored per device in localStorage (`src/lib/colony-store.ts`); pages read it through `useShell()` from `AppShell`.
- Incident photos live in the private `incident-photos` bucket under `<colony_id>/...` and are shown via signed URLs.
- Volunteers may exist as pending profiles without authentication; activation is an admin server operation that creates access and transfers future assignments while preserving historical references.

- Offline support uses vite-plugin-pwa (generateSW, /sw.js) registered only via src/lib/pwa.ts guards, plus a persisted React Query cache; offline writes rely on paused mutations — keeps preview safe and avoids a custom sync layer.
- Roles are admin, coordinator, volunteer; `is_manager()` (admin or coordinator) gates inventory, incident management, reading all profiles/roles and editing colonies; coordinators in /admin can create and edit non-admin volunteers (contact, colonies, active, access) and create/edit colonies, but never assign shift weekdays, coordinator or admin roles, or delete users; admin/coordinator profiles are readable by everyone so incident assignees show.
- Colony stock lives in `colony_inventory` (quantity + min threshold); managers edit items, today's on-shift volunteer may only change quantity (enforced by trigger). `colony_supplies` is deprecated.
- Interface language (es/en) uses inline useT()(es, en) from src/lib/i18n.ts with localStorage; Spanish is source text and SSR default — avoids a dictionary layer and hydration mismatch.
- Fixed weekly shift days live in `user_colonies.shift_weekdays` (array; `shift_weekday` deprecated, synced by trigger, admin-only); `ensure_recurring_shifts` tops shifts up a year ahead whenever a colony's shifts are read, so fixed days never expire.
- Volunteer-visible bottom tabs are configured per colony in `colonies.enabled_tabs`; AppShell filters tabs and redirects hidden paths for non-managers only — managers always see every tab to keep oversight.
