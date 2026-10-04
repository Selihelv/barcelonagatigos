import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Check, ChevronDown, Clock, LogOut, Settings, Sun, TriangleAlert, UserRound, Users } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useColonies, useMe, type Colony, type Profile } from "@/lib/queries";
import { setSelectedColony, useSelectedColonyId } from "@/lib/colony-store";
import { initials } from "@/lib/labels";
import { NotificationsBell } from "@/components/NotificationsBell";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type ShellCtx = { colony: Colony; profile: Profile; isAdmin: boolean; isManager: boolean; userId: string };
const Ctx = createContext<ShellCtx | null>(null);
export function useShell() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useShell outside AppShell");
  return v;
}

function CenterMsg({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-6 text-center">
      <div className="max-w-sm">
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-3xl bg-primary text-3xl text-primary-foreground">
          🐾
        </div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {children}
      </div>
    </div>
  );
}

function ColonyList({
  colonies,
  selected,
  onPick,
}: {
  colonies: Colony[];
  selected?: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <div className="space-y-3">
      {colonies.map((c) => (
        <button
          key={c.id}
          onClick={() => onPick(c.id)}
          className="card-soft flex w-full items-center gap-4 p-4 text-left transition-transform active:translate-y-0.5"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-xl">
            🐈
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg font-semibold">{c.name}</span>
            {c.description && (
              <span className="block truncate text-sm text-muted-foreground">{c.description}</span>
            )}
          </span>
          {selected === c.id && <Check className="size-5 text-mint" />}
        </button>
      ))}
    </div>
  );
}

const TABS = [
  { to: "/hoy", label: "Hoy", icon: Sun },
  { to: "/turnos", label: "Turnos", icon: Clock },
  { to: "/equipo", label: "Equipo", icon: Users },
  { to: "/incidencias", label: "Incidencias", icon: TriangleAlert },
] as const;

function greetingFor(name: string) {
  const h = new Date().getHours();
  const first = name.trim().split(/\s+/)[0] ?? "";
  const g = h >= 6 && h < 14 ? "¡Buenos días" : h >= 14 && h < 21 ? "¡Buenas tardes" : "¡Buenas noches";
  return `${g}${first ? `, ${first}` : ""}! 🐾`;
}

export function AppShell({
  eyebrow,
  children,
  hideTabs,
  greet,
}: {
  eyebrow?: string;
  children: ReactNode;
  hideTabs?: boolean;
  greet?: boolean;
}) {
  const me = useMe();
  const colonies = useColonies();
  const selectedId = useSelectedColonyId();
  const [picker, setPicker] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const active = (colonies.data ?? []).filter((c) => c.active);
  const current = active.find((c) => c.id === selectedId);

  useEffect(() => {
    if (!colonies.data) return;
    if (!current && active.length === 1) setSelectedColony(active[0]!.id);
  }, [colonies.data, current, active]);

  const signOut = async () => {
    await supabase.auth.signOut();
    qc.clear();
    setSelectedColony(null);
    navigate({ to: "/auth" });
  };

  if (me.isLoading || colonies.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="size-10 animate-spin rounded-full border-4 border-primary/30 border-t-primary" />
      </div>
    );
  }
  if (!me.data?.profile) return <CenterMsg title="No se pudo cargar tu perfil" />;
  if (!me.data.profile.active) {
    return (
      <CenterMsg title="Cuenta desactivada">
        <p className="mt-2 text-muted-foreground">
          Habla con la persona administradora de la asociación.
        </p>
        <button onClick={signOut} className="mt-6 font-semibold text-primary">
          Cerrar sesión
        </button>
      </CenterMsg>
    );
  }
  if (active.length === 0) {
    return (
      <CenterMsg title="Aún no tienes colonia">
        <p className="mt-2 text-muted-foreground">
          Pide a una persona administradora que te añada a una colonia.
        </p>
        <button onClick={signOut} className="mt-6 font-semibold text-primary">
          Cerrar sesión
        </button>
      </CenterMsg>
    );
  }
  if (!current) {
    return (
      <div className="mx-auto min-h-screen max-w-lg px-5 py-10">
        <h1 className="mb-1 text-3xl font-semibold">¿Con qué colonia vas hoy?</h1>
        <p className="mb-6 text-muted-foreground">Podrás cambiarla cuando quieras.</p>
        <ColonyList colonies={active} onPick={(id) => setSelectedColony(id)} />
      </div>
    );
  }

  const { profile, isAdmin, isManager, user } = me.data;
  const today = format(new Date(), "EEEE d MMMM", { locale: es });

  return (
    <Ctx.Provider value={{ colony: current, profile, isAdmin, isManager, userId: user.id }}>
      <div className="mx-auto flex min-h-screen max-w-lg flex-col">
        <header className="shadow-header rounded-b-[2rem] bg-primary px-5 pt-6 pb-8 text-primary-foreground">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm font-semibold tracking-[0.12em] uppercase opacity-80">
              {eyebrow ?? today}
            </p>
            <div className="flex items-center gap-2">
            {isManager && (
              <Link
                to="/admin"
                aria-label="Administración"
                title="Administración"
                className="grid size-9 place-items-center rounded-full bg-primary-foreground/20 outline-1 -outline-offset-1 outline-primary-foreground/30"
              >
                <Settings className="size-5" />
              </Link>
            )}
            <NotificationsBell userId={user.id} />
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Mi cuenta"
                className="grid size-9 place-items-center rounded-full bg-primary-foreground/20 text-[11px] font-extrabold outline-1 -outline-offset-1 outline-primary-foreground/30"
              >
                {initials(profile.name)}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  {profile.name}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {isAdmin ? "Administrador/a" : isManager ? "Coordinación" : "Voluntario/a"}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/cuenta">
                    <UserRound /> Mi cuenta
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={signOut}>
                  <LogOut /> Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            </div>
          </div>
          <button
            onClick={() => active.length > 1 && setPicker(true)}
            className="flex items-center gap-2 text-left transition-transform active:translate-y-0.5"
          >
            <h1 className="text-[2.2rem] leading-none font-semibold text-balance">{current.name}</h1>
            {active.length > 1 && (
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-foreground text-primary">
                <ChevronDown className="size-5" />
              </span>
            )}
          </button>
          {greet && (
            <p className="mt-2 font-display text-lg font-semibold">{greetingFor(profile.name)}</p>
          )}
          {current.welcome_message && (
            <p className="mt-2 max-w-md text-sm font-semibold text-primary-foreground/85">{current.welcome_message}</p>
          )}
        </header>

        <main className="-mt-4 flex-1 px-5 pb-32">{children}</main>

        {!hideTabs && (
          <nav className="shadow-nav fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-lg items-end justify-between rounded-t-[1.75rem] bg-card px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ring-1 ring-border">
            {TABS.map((t) => (
              <Link
                key={t.to}
                to={t.to}
                className="group flex flex-col items-center gap-1 text-foreground/40"
                activeProps={{ className: "text-primary", "data-active": "true" } as any}
              >
                <t.icon className="size-6" strokeWidth={2.4} />
                <span className="font-display text-[11px] font-semibold">{t.label}</span>
                <span className="h-1 w-6 rounded-full bg-transparent group-data-[active=true]:bg-primary" />
              </Link>
            ))}
          </nav>
        )}

        <Dialog open={picker} onOpenChange={setPicker}>
          <DialogContent className="bg-background">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">Cambiar de colonia</DialogTitle>
            </DialogHeader>
            <ColonyList
              colonies={active}
              selected={current.id}
              onPick={(id) => {
                setSelectedColony(id);
                setPicker(false);
              }}
            />
          </DialogContent>
        </Dialog>
      </div>
    </Ctx.Provider>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mt-7 mb-3 flex items-end justify-between gap-3">
      <h2 className="text-2xl leading-tight font-semibold text-balance">{children}</h2>
      {right}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-border px-4 py-6 text-center text-sm font-semibold text-muted-foreground">
      {children}
    </div>
  );
}
