import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Contraseña cambiada");
      setPassword("");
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

      <SectionTitle>Contraseña</SectionTitle>
      <div className="card-soft space-y-3 p-4">
        <div className="space-y-1.5"><Label>Nueva contraseña (mín. 8)</Label><Input type="password" className={field} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <Button size="lg" variant="outline" className="w-full" disabled={password.length < 8 || changePw.isPending} onClick={() => changePw.mutate()}>Cambiar contraseña</Button>
      </div>
    </>
  );
}
