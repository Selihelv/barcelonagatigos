import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nueva contraseña — Colonias" },
      { name: "description", content: "Elige una nueva contraseña para tu cuenta de voluntario." },
      { property: "og:title", content: "Nueva contraseña — Colonias" },
      { property: "og:description", content: "Elige una nueva contraseña para tu cuenta de voluntario." },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Contraseña actualizada");
    navigate({ to: "/hoy" });
  };

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="mb-6 text-3xl font-semibold">Nueva contraseña</h1>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>Contraseña</Label>
          <Input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 bg-card" />
        </div>
        <Button type="submit" size="xl" disabled={busy}>Guardar</Button>
      </form>
    </div>
  );
}
