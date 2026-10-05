import { createFileRoute, Link } from "@tanstack/react-router";
import { useT, useLabels, useDateLocale, useLang, setLang } from "@/lib/i18n";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const lang = useLang();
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
      toast.success(tr("Datos guardados", "Details saved"));
      qc.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const changePw = useMutation({
    mutationFn: async () => {
      if (!profile.email) throw new Error(tr("Tu cuenta no tiene correo asociado", "Your account has no email"));
      const { error: authErr } = await supabase.auth.signInWithPassword({ email: profile.email, password: current });
      if (authErr) throw new Error(tr("La contraseña actual no es correcta", "Current password is incorrect"));
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(tr("Contraseña cambiada", "Password changed"));
      setPassword("");
      setCurrent("");
      setConfirm("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <Link to="/hoy" className="card-soft mb-4 inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold">
        <ArrowLeft className="size-4" /> {tr("Volver", "Back")}
      </Link>
      <div className="card-soft space-y-3 p-4">
        <div>
          <p className="text-sm text-muted-foreground">{tr("Correo", "Email")}</p>
          <p className="font-semibold">{profile.email}</p>
          <p className="text-sm text-muted-foreground">{isAdmin ? tr("Administrador/a", "Administrator") : tr("Voluntario/a", "Volunteer")}</p>
        </div>
        <div className="space-y-1.5"><Label>{tr("Nombre", "Name")}</Label><Input className={field} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>{tr("Teléfono", "Phone")}</Label><Input type="tel" className={field} maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>{tr("Sobre mí", "About me")}</Label><Textarea className="bg-card" maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
        <Button size="xl" disabled={!name.trim() || save.isPending} onClick={() => save.mutate()}>{tr("Guardar", "Save")}</Button>
      </div>

      <SectionTitle>{tr("Idioma de la aplicación", "App language")}</SectionTitle>
      <div className="card-soft grid grid-cols-2 gap-2 p-2">
        {([["es", "Español"], ["en", "English"]] as const).map(([l, label]) => (
          <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}
            className={"h-12 rounded-xl font-display font-semibold transition-colors " + (lang === l ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground")}>
            {label}
          </button>
        ))}
      </div>

      <SectionTitle>{tr("Mi día de turno", "My shift day")}</SectionTitle>
      <MyWeekdays userId={profile.id} />

      <SectionTitle>{tr("Contraseña", "Password")}</SectionTitle>
      <div className="card-soft space-y-3 p-4">
        <div className="space-y-1.5"><Label>{tr("Contraseña actual", "Current password")}</Label><Input type="password" autoComplete="current-password" className={field} value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>{tr("Nueva contraseña (mín. 8)", "New password (min. 8)")}</Label><Input type="password" autoComplete="new-password" className={field} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>{tr("Repite la nueva contraseña", "Repeat new password")}</Label><Input type="password" autoComplete="new-password" className={field} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
        {confirm && confirm !== password && <p className="text-sm text-destructive">{tr("Las contraseñas no coinciden", "Passwords do not match")}</p>}
        <p className="text-xs text-muted-foreground">{tr("Si entras con Google, no necesitas contraseña.", "If you sign in with Google, you don't need a password.")}</p>
        <Button size="lg" variant="outline" className="w-full" disabled={!current || password.length < 8 || password !== confirm || changePw.isPending} onClick={() => changePw.mutate()}>{tr("Cambiar contraseña", "Change password")}</Button>
      </div>
    </>
  );
}

function MyWeekdays({ userId }: { userId: string }) {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const rows = useQuery({
    queryKey: ["my_colonies", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_colonies")
        .select("colony_id, shift_weekdays, colonies(name)")
        .eq("user_id", userId);
      if (error) throw error;
      return data;
    },
  });
  const list = rows.data ?? [];
  return (
    <div className="card-soft space-y-3 p-4">
      {list.length === 0 && <p className="text-sm text-muted-foreground">{tr("No estás en ninguna colonia.", "You are not in any colony.")}</p>}
      {list.map((r) => (
        <div key={r.colony_id} className="flex items-center justify-between gap-3">
          <span className="font-semibold">{r.colonies?.name ?? "Colonia"}</span>
          <span className="text-sm text-muted-foreground">
            {!r.shift_weekdays?.length ? tr("Sin día fijo", "No fixed day") : r.shift_weekdays.map((d) => LB.WEEKDAYS[d]).join(", ")}
          </span>
        </div>
      ))}
      <p className="text-xs text-muted-foreground">{tr("El día fijo de turno lo asigna un administrador.", "Your fixed shift day is assigned by an administrator.")}</p>
    </div>
  );
}
