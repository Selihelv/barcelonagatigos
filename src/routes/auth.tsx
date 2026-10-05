import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import logo from "@/assets/logo.png";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Colonias" },
      { name: "description", content: "Inicia sesión para ver tus turnos y tareas de la colonia." },
      { property: "og:title", content: "Entrar — Colonias" },
      { property: "og:description", content: "Inicia sesión para ver tus turnos y tareas de la colonia." },
    ],
  }),
  component: AuthPage,
});

type Mode = "login" | "signup" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/hoy" });
    });
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) navigate({ to: "/hoy" });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { name } },
        });
        if (error) throw error;
        setSent("Revisa tu correo para confirmar la cuenta.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent("Te hemos enviado un enlace para cambiar la contraseña.");
      }
    } catch (err: any) {
      toast.error(
        err.message === "Invalid login credentials" ? "Correo o contraseña incorrectos" : err.message,
      );
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) toast.error("No se pudo entrar con Google");
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col">
      <header className="shadow-header rounded-b-[2rem] bg-primary px-6 pt-14 pb-10 text-primary-foreground">
        <div className="mx-auto mb-6 w-fit rounded-3xl bg-card px-6 py-3 shadow-sm"><img src={logo} alt="Barcelona Gat i Gos" className="h-28 w-auto" /></div>
        <h1 className="text-[2.6rem] leading-none font-semibold">Colonias</h1>
        <p className="mt-2 font-semibold opacity-85">Cuidamos juntos de nuestros gatos.</p>
      </header>
      <main className="flex-1 px-6 py-8">
        {sent ? (
          <div className="card-soft p-6 text-center">
            <p className="font-display text-xl font-semibold">{sent}</p>
            <Button variant="link" onClick={() => { setSent(null); setMode("login"); }}>
              Volver
            </Button>
          </div>
        ) : (
          <>
            <h2 className="mb-5 text-2xl font-semibold">
              {mode === "login" ? "Entrar" : mode === "signup" ? "Crear cuenta" : "Recuperar contraseña"}
            </h2>
            <form onSubmit={submit} className="space-y-4">
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <Label>Nombre</Label>
                  <Input required value={name} onChange={(e) => setName(e.target.value)} className="h-12 bg-card" />
                </div>
              )}
              <div className="space-y-1.5">
                <Label>Correo electrónico</Label>
                <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 bg-card" />
              </div>
              {mode !== "forgot" && (
                <div className="space-y-1.5">
                  <Label>Contraseña</Label>
                  <Input
                    type="password"
                    required
                    minLength={8}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-12 bg-card"
                  />
                </div>
              )}
              <Button type="submit" size="xl" disabled={busy}>
                {busy ? "Un momento…" : mode === "login" ? "Entrar" : mode === "signup" ? "Crear cuenta" : "Enviar enlace"}
              </Button>
            </form>
            {mode !== "forgot" && (
              <>
                <div className="my-5 text-center text-sm text-muted-foreground">o</div>
                <Button variant="outline" size="xl" onClick={google}>
                  Continuar con Google
                </Button>
              </>
            )}
            <div className="mt-6 flex flex-col items-center gap-2 text-sm font-semibold">
              {mode === "login" ? (
                <>
                  <button className="text-primary" onClick={() => setMode("signup")}>¿No tienes cuenta? Regístrate</button>
                  <button className="text-muted-foreground" onClick={() => setMode("forgot")}>He olvidado mi contraseña</button>
                </>
              ) : (
                <button className="text-primary" onClick={() => setMode("login")}>Ya tengo cuenta</button>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
