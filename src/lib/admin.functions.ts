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

const createSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(72),
  name: z.string().trim().min(1).max(100),
  role: z.enum(["admin", "volunteer"]),
  colonies: z
    .array(
      z.object({
        colony_id: z.string().uuid(),
        shift_weekday: z.number().int().min(0).max(6).nullable(),
      }),
    )
    .max(50),
});

export const createVolunteer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { name: data.name },
    });
    if (error || !created.user) throw new Error(error?.message ?? "No se pudo crear el usuario");
    const id = created.user.id;
    if (data.role === "admin") {
      await supabaseAdmin.from("user_roles").delete().eq("user_id", id);
      await supabaseAdmin.from("user_roles").insert({ user_id: id, role: "admin" });
    }
    if (data.colonies.length) {
      await supabaseAdmin.from("user_colonies").insert(
        data.colonies.map((c) => ({ user_id: id, colony_id: c.colony_id, shift_weekday: c.shift_weekday })),
      );
    }
    return { id };
  });

const roleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["admin", "volunteer"]),
});

export const setUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => roleSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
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
    await assertAdmin(context);
    const { data, error } = await context.supabase.from("user_roles").select("user_id, role");
    if (error) throw new Error(error.message);
    return data as { user_id: string; role: "admin" | "volunteer" }[];
  });

export const deleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) throw new Error("No puedes eliminar tu propia cuenta");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const today = new Date().toISOString().slice(0, 10);
    await supabaseAdmin.from("shifts").delete().eq("volunteer_id", data.userId).eq("status", "scheduled").gte("date", today);
    await supabaseAdmin.from("user_colonies").delete().eq("user_id", data.userId);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    const { error: pe } = await supabaseAdmin
      .from("profiles")
      .update({ active: false, deleted_at: new Date().toISOString(), email: null, phone: null, bio: null })
      .eq("id", data.userId);
    if (pe) throw new Error(pe.message);
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error && !/not found/i.test(error.message)) throw new Error(error.message);
    return { ok: true };
  });
