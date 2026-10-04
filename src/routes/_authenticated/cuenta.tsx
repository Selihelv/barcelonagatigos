import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WEEKDAYS } from "@/lib/labels";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, SectionTitle, useShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/cuenta")({
  head: () => ({
    meta: [
      { title: "Mi cuenta — Colonias" },
      { name: "description", content: "Consulta y cambia los datos de tu cuenta de voluntario." },
      { property: "og:title", content: "Mi cuenta — Colonias" },
      { property: "og:description", content: "Consulta y cambia los datos de tu cuenta de voluntario." },
    ],
  }),
  component: () => (
    <AppShell eyebrow="Mi cuenta">
      <Account />
    </AppShell>
  ),
});

const field = "h-11 bg-card";

function Account() {
  const { profile, isAdmin } = useShell();
  const qc = useQueryClient();
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [password, setPassword] = useState("");
  const [current, setCurrent] = useState("");
  const [confirm, setConfirm] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update({ name: name.trim(), phone: phone.trim() || null, bio: bio.trim() || null })
        .eq("id", profile.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Datos guardados");
      qc.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const changePw = useMutation({
    mutationFn: async () => {
      if (!profile.email) throw new Error("Tu cuenta no tiene correo asociado");
      const { error: authErr } = await supabase.auth.signInWithPassword({ email: profile.email, password: current });
      if (authErr) throw new Error("La contraseña actual no es correcta");
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Contraseña cambiada");
      setPassword("");
      setCurrent("");
      setConfirm("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <Link to="/hoy" className="card-soft mb-4 inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold">
        <ArrowLeft className="size-4" /> Volver
      </Link>
      <div className="card-soft space-y-3 p-4">
        <div>
          <p className="text-sm text-muted-foreground">Correo</p>
          <p className="font-semibold">{profile.email}</p>
          <p className="text-sm text-muted-foreground">{isAdmin ? "Administrador/a" : "Voluntario/a"}</p>
        </div>
        <div className="space-y-1.5"><Label>Nombre</Label><Input className={field} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Teléfono</Label><Input type="tel" className={field} maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Sobre mí</Label><Textarea className="bg-card" maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
        <Button size="xl" disabled={!name.trim() || save.isPending} onClick={() => save.mutate()}>Guardar</Button>
      </div>

      <SectionTitle>Mi día de turno</SectionTitle>
      <MyWeekdays userId={profile.id} />

      <SectionTitle>Contraseña</SectionTitle>
      <div className="card-soft space-y-3 p-4">
        <div className="space-y-1.5"><Label>Contraseña actual</Label><Input type="password" autoComplete="current-password" className={field} value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Nueva contraseña (mín. 8)</Label><Input type="password" autoComplete="new-password" className={field} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Repite la nueva contraseña</Label><Input type="password" autoComplete="new-password" className={field} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
        {confirm && confirm !== password && <p className="text-sm text-destructive">Las contraseñas no coinciden</p>}
        <p className="text-xs text-muted-foreground">Si entras con Google, no necesitas contraseña.</p>
        <Button size="lg" variant="outline" className="w-full" disabled={!current || password.length < 8 || password !== confirm || changePw.isPending} onClick={() => changePw.mutate()}>Cambiar contraseña</Button>
      </div>
    </>
  );
}

function MyWeekdays({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const rows = useQuery({
    queryKey: ["my_colonies", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_colonies")
        .select("colony_id, shift_weekday, colonies(name)")
        .eq("user_id", userId);
      if (error) throw error;
      return data;
    },
  });
  const set = useMutation({
    mutationFn: async ({ colonyId, v }: { colonyId: string; v: string }) => {
      const { error } = await supabase.rpc("set_my_shift_weekday", {
        _colony_id: colonyId,
        _weekday: (v === "none" ? null : Number(v)) as number,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Día de turno actualizado");
      qc.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const list = rows.data ?? [];
  return (
    <div className="card-soft space-y-3 p-4">
      {list.length === 0 && <p className="text-sm text-muted-foreground">No estás en ninguna colonia.</p>}
      {list.map((r) => (
        <div key={r.colony_id} className="space-y-1.5">
          <Label>{r.colonies?.name ?? "Colonia"}</Label>
          <Select
            value={r.shift_weekday == null ? "none" : String(r.shift_weekday)}
            onValueChange={(v) => set.mutate({ colonyId: r.colony_id, v })}
            disabled={set.isPending}
          >
            <SelectTrigger className={field}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Sin día fijo</SelectItem>
              {WEEKDAYS.map((d, i) => <SelectItem key={d} value={String(i)}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      ))}
      <p className="text-xs text-muted-foreground">Al cambiar el día, tus turnos futuros se mueven a ese día cada semana.</p>
    </div>
  );
}
