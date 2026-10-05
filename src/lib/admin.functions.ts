import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("No autorizado");
}

/** Admin, or coordinator acting on a non-admin target. Returns true if caller is admin. */
async function assertCanManage(context: { supabase: any; userId: string }, targetId: string) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (isAdmin) return true;
  const { data: isCoord } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "coordinator" });
  if (!isCoord) throw new Error("No autorizado");
  const { data: targetAdmin } = await context.supabase.rpc("has_role", { _user_id: targetId, _role: "admin" });
  if (targetAdmin) throw new Error("Solo un administrador puede modificar a otro administrador");
  return false;
}

const createSchema = z.object({
  email: z.union([z.string().trim().email().max(255), z.literal("")]),
  password: z.string().max(72),
  name: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(40).optional(),
  role: z.enum(["admin", "coordinator", "volunteer"]),
  colonies: z
    .array(
      z.object({
        colony_id: z.string().uuid(),
        shift_weekdays: z.array(z.number().int().min(0).max(6)).max(7).default([]),
      }),
    )
    .max(50),
}).superRefine((data, ctx) => {
  if (data.email && data.password.length < 8) {
    ctx.addIssue({ code: "custom", path: ["password"], message: "La contraseña debe tener al menos 8 caracteres" });
  }
  if (!data.email && data.role === "admin") {
    ctx.addIssue({ code: "custom", path: ["role"], message: "Un administrador necesita acceso a la aplicación" });
  }
});

export const createVolunteer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) {
      const { data: mgr } = await context.supabase.rpc("is_manager");
      if (!mgr) throw new Error("No autorizado");
      if (data.role !== "volunteer") throw new Error("Solo un administrador puede crear coordinadores o administradores");
      // Coordinators never assign shifts.
      data.colonies = data.colonies.map((c) => ({ ...c, shift_weekdays: [] }));
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.role === "coordinator") data.colonies = data.colonies.map((c) => ({ ...c, shift_weekdays: [] }));
    if (!data.email) {
      const id = crypto.randomUUID();
      const { error: profileError } = await supabaseAdmin.from("profiles").insert({
        id,
        name: data.name,
        phone: data.phone || null,
        pending_access: true,
      });
      if (profileError) throw new Error(profileError.message);
      const { error: roleError } = await supabaseAdmin.from("user_roles").insert({ user_id: id, role: data.role });
      if (roleError) throw new Error(roleError.message);
      if (data.colonies.length) {
        const { error: colonyError } = await supabaseAdmin.from("user_colonies").insert(
          data.colonies.map((c) => ({ user_id: id, colony_id: c.colony_id, shift_weekdays: c.shift_weekdays })),
        );
        if (colonyError) throw new Error(colonyError.message);
      }
      return { id, pending: true };
    }
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { name: data.name },
    });
    if (error || !created.user) throw new Error(error?.message ?? "No se pudo crear el usuario");
    const id = created.user.id;
    const { error: profileError } = await supabaseAdmin.from("profiles").update({ phone: data.phone || null }).eq("id", id);
    if (profileError) throw new Error(profileError.message);
    if (data.role !== "volunteer") {
      await supabaseAdmin.from("user_roles").delete().eq("user_id", id);
      await supabaseAdmin.from("user_roles").insert({ user_id: id, role: data.role });
    }
    if (data.colonies.length) {
      await supabaseAdmin.from("user_colonies").insert(
        data.colonies.map((c) => ({ user_id: id, colony_id: c.colony_id, shift_weekdays: c.shift_weekdays })),
      );
    }
    return { id, pending: false };
  });

const activateSchema = z.object({
  userId: z.string().uuid(),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(72),
});

export const activateVolunteer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => activateSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertCanManage(context, data.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pending, error: pendingError } = await supabaseAdmin
      .from("profiles")
      .select("name, phone, bio, active, pending_access")
      .eq("id", data.userId)
      .single();
    if (pendingError || !pending?.pending_access) throw new Error("Este voluntario ya tiene acceso");
    const [{ data: memberships, error: membershipsError }, { data: roles, error: rolesError }] = await Promise.all([
      supabaseAdmin.from("user_colonies").select("colony_id, shift_weekday, shift_weekdays").eq("user_id", data.userId),
      supabaseAdmin.from("user_roles").select("role").eq("user_id", data.userId),
    ]);
    if (membershipsError) throw new Error(membershipsError.message);
    if (rolesError) throw new Error(rolesError.message);
    const role = roles?.some((r) => r.role === "admin")
      ? "admin"
      : roles?.some((r) => r.role === "coordinator") ? "coordinator" : "volunteer";
    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { name: pending.name },
    });
    if (createError || !created.user) throw new Error(createError?.message ?? "No se pudo crear el acceso");
    const newId = created.user.id;
    const { error: newProfileError } = await supabaseAdmin.from("profiles").update({
      name: pending.name,
      phone: pending.phone,
      bio: pending.bio,
      active: pending.active,
      pending_access: false,
    }).eq("id", newId);
    if (newProfileError) throw new Error(newProfileError.message);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", newId);
    const { error: newRoleError } = await supabaseAdmin.from("user_roles").insert({ user_id: newId, role });
    if (newRoleError) throw new Error(newRoleError.message);
    if (memberships?.length) {
      const { error: copyError } = await supabaseAdmin.from("user_colonies").upsert(
        memberships.map((m) => ({ user_id: newId, colony_id: m.colony_id, shift_weekday: m.shift_weekday, shift_weekdays: m.shift_weekdays })),
        { onConflict: "user_id,colony_id" },
      );
      if (copyError) throw new Error(copyError.message);
    }
    const today = new Date().toISOString().slice(0, 10);
    const { error: shiftsError } = await supabaseAdmin.from("shifts").update({ volunteer_id: newId, original_volunteer_id: newId })
      .eq("volunteer_id", data.userId).eq("status", "scheduled").gte("date", today);
    if (shiftsError) throw new Error(shiftsError.message);
    await supabaseAdmin.from("user_colonies").delete().eq("user_id", data.userId);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    const { error: archiveError } = await supabaseAdmin.from("profiles").update({
      active: false,
      pending_access: false,
      deleted_at: new Date().toISOString(),
    }).eq("id", data.userId);
    if (archiveError) throw new Error(archiveError.message);
    return { id: newId };
  });

const roleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["admin", "coordinator", "volunteer"]),
});

export const setUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => roleSchema.parse(d))
  .handler(async ({ data, context }) => {
    const callerAdmin = await assertCanManage(context, data.userId);
    if (!callerAdmin && data.role === "admin") throw new Error("Solo un administrador puede asignar el rol de administrador");
    if (!callerAdmin) {
      const { data: targetCoord } = await context.supabase.rpc("has_role", { _user_id: data.userId, _role: "coordinator" });
      if (!!targetCoord !== (data.role === "coordinator")) throw new Error("Solo un administrador puede dar o quitar el rol de coordinador");
    }
    if (data.userId === context.userId && data.role !== "admin") {
      throw new Error("No puedes quitarte tu propio rol de administrador");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    const { error } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: data.userId, role: data.role });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listRoles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: mgr } = await context.supabase.rpc("is_manager");
    if (!mgr) throw new Error("No autorizado");
    const { data, error } = await context.supabase.from("user_roles").select("user_id, role");
    if (error) throw new Error(error.message);
    return data as { user_id: string; role: "admin" | "coordinator" | "volunteer" }[];
  });

export const deleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) throw new Error("No puedes eliminar tu propia cuenta");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const today = new Date().toISOString().slice(0, 10);
    // Future shifts they held as a replacement go back to the original volunteer.
    const { data: covered } = await supabaseAdmin
      .from("shifts")
      .select("id, original_volunteer_id")
      .eq("replacement_volunteer_id", data.userId)
      .eq("status", "covered")
      .gte("date", today);
    for (const s of covered ?? []) {
      if (s.original_volunteer_id && s.original_volunteer_id !== data.userId) {
        await supabaseAdmin
          .from("shifts")
          .update({ status: "scheduled", volunteer_id: s.original_volunteer_id, original_volunteer_id: null, replacement_volunteer_id: null })
          .eq("id", s.id);
      }
    }
    await supabaseAdmin.from("shifts").delete()
      .or(`volunteer_id.eq.${data.userId},original_volunteer_id.eq.${data.userId}`)
      .gte("date", today);
    await supabaseAdmin.from("notifications").delete().eq("user_id", data.userId);
    await supabaseAdmin.from("user_colonies").delete().eq("user_id", data.userId);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    const { error: pe } = await supabaseAdmin
      .from("profiles")
      .update({
        name: "Usuario suprimido",
        removed: true,
        active: false,
        deleted_at: new Date().toISOString(),
        email: null,
        phone: null,
        bio: null,
        usual_shift: null,
      })
      .eq("id", data.userId);
    if (pe) throw new Error(pe.message);
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error && !/not found/i.test(error.message)) throw new Error(error.message);
    return { ok: true };
  });
