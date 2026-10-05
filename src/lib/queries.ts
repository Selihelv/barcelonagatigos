import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "./labels";

export type Profile = Tables<"profiles">;
export type Colony = Tables<"colonies">;
export type Shift = Tables<"shifts">;
export type Incident = Tables<"incidents">;
export type Task = Tables<"tasks">;

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (!user) return null;
      const profile = unwrap(
        await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      );
      const roles = unwrap(await supabase.from("user_roles").select("role").eq("user_id", user.id));
      return {
        user,
        profile: profile as Profile | null,
        isAdmin: (roles ?? []).some((r) => r.role === "admin"),
        isManager: (roles ?? []).some((r) => r.role === "admin" || r.role === "coordinator"),
      };
    },
  });
}

export function useColonies() {
  return useQuery({
    queryKey: ["colonies"],
    queryFn: async () =>
      unwrap(await supabase.from("colonies").select("*").order("name")) as Colony[],
  });
}

/** All profiles visible to the current user (RLS scopes them). */
export function useProfiles() {
  return useQuery({
    queryKey: ["profiles"],
    queryFn: async () =>
      unwrap(await supabase.from("profiles").select("*").order("name")) as Profile[],
  });
}

export function useProfileMap() {
  const q = useProfiles();
  const map = new Map<string, Profile>();
  (q.data ?? []).forEach((p) => map.set(p.id, p));
  return (id: string | null | undefined) => (id ? (map.get(id)?.name ?? (q.data ? "" : "—")) : "Sin asignar");
}

export type Member = Profile & { shift_weekdays: number[] };

export function useColonyMembers(colonyId: string | undefined) {
  return useQuery({
    queryKey: ["members", colonyId],
    enabled: !!colonyId,
    queryFn: async () => {
      const rows = unwrap(
        await supabase.from("user_colonies").select("shift_weekdays, profiles(*)").eq("colony_id", colonyId!),
      ) as { shift_weekdays: number[]; profiles: Profile | null }[];
      return rows
        .filter((r): r is { shift_weekdays: number[]; profiles: Profile } => !!r.profiles)
        .map((r) => ({ ...r.profiles, shift_weekdays: r.shift_weekdays ?? [] }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
  });
}

export function useIncidents(colonyId: string | undefined) {
  return useQuery({
    queryKey: ["incidents", colonyId],
    enabled: !!colonyId,
    queryFn: async () =>
      unwrap(
        await supabase
          .from("incidents")
          .select("*")
          .eq("colony_id", colonyId!)
          .order("created_at", { ascending: false }),
      ) as Incident[],
  });
}

const toppedUp = new Set<string>();
export function useShiftsRange(colonyId: string | undefined, from: string, to: string) {
  return useQuery({
    queryKey: ["shifts", colonyId, from, to],
    enabled: !!colonyId,
    queryFn: async () => {
      if (!toppedUp.has(colonyId!)) {
        toppedUp.add(colonyId!);
        // Keep recurring weekly shifts topped up a year ahead so they never run out.
        await supabase.rpc("ensure_recurring_shifts", { _colony_id: colonyId! });
      }
      return unwrap(
        await supabase
          .from("shifts")
          .select("*")
          .eq("colony_id", colonyId!)
          .gte("date", from)
          .lte("date", to)
          .order("date")
          .order("start_time"),
      ) as Shift[];
    },
  });
}

export function useTasks(colonyId: string | undefined) {
  return useQuery({
    queryKey: ["tasks", colonyId],
    enabled: !!colonyId,
    queryFn: async () =>
      unwrap(
        await supabase
          .from("tasks")
          .select("*")
          .eq("colony_id", colonyId!)
          .order("sort_order")
          .order("created_at"),
      ) as Task[],
  });
}

export function useShiftChanges(colonyId: string | undefined, limit = 30) {
  return useQuery({
    queryKey: ["shift_changes", colonyId, limit],
    enabled: !!colonyId,
    queryFn: async () =>
      unwrap(
        await supabase
          .from("shift_changes")
          .select("*, shifts(date, start_time, end_time)")
          .eq("colony_id", colonyId!)
          .order("changed_at", { ascending: false })
          .limit(limit),
      ),
  });
}

export async function signedPhotoUrl(path: string) {
  const { data } = await supabase.storage.from("incident-photos").createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

/** True when a referenced person is not visible to the current user (e.g. a removed account). */
export function useIsHidden() {
  const q = useProfiles();
  const ids = new Set((q.data ?? []).filter((p) => !p.removed && p.active).map((p) => p.id));
  return (id: string | null | undefined) => !!id && !!q.data && !ids.has(id);
}
