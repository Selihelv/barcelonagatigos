import logo from "@/assets/logo.png";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { format } from "date-fns";
import { Check, ChevronDown, Clock, LogOut, Settings, Sun, TriangleAlert, UserRound, Users } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useColonies, useMe, type Colony, type Profile } from "@/lib/queries";
import { setSelectedColony, useSelectedColonyId } from "@/lib/colony-store";
import { initials } from "@/lib/labels";
import { setLang, useDateLocale, useLang, useT } from "@/lib/i18n";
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
  here = "",
}: {
  colonies: Colony[];
  selected?: string | null;
  onPick: (id: string) => void;
  here?: string;
}) {
  return (
    <div className="space-y-3">
      {colonies.map((c) => {
        const on = selected === c.id;
        return (
          <button
            key={c.id}
            onClick={() => onPick(c.id)}
            className={`card-soft flex w-full items-center gap-4 p-4 text-left transition-transform active:translate-y-0.5 ${
              on ? "bg-primary/10 ring-2 ring-primary" : "hover:bg-muted/60"
            }`}
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-xl">
              🐈
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-display text-lg font-semibold">{c.name}</span>
              {c.description && (
                <span className="block truncate text-sm text-muted-foreground">{c.description}</span>
              )}
            </span>
            {on && (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-mint/20 px-2 py-1 text-xs font-bold text-foreground">
                <Check className="size-4 text-mint" />
                {here}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

const TABS = [
  { to: "/hoy", label: "Hoy", en: "Today", icon: Sun },
  { to: "/turnos", label: "Turnos", en: "Shifts", icon: Clock },
  { to: "/equipo", label: "Equipo", en: "Team", icon: Users },
  { to: "/incidencias", label: "Incidencias", en: "Incidents", icon: TriangleAlert },
] as const;

function greetingFor(name: string, en: boolean) {
  const h = new Date().getHours();
  const first = name.trim().split(/\s+/)[0] ?? "";
  const g = en
    ? h >= 6 && h < 14 ? "Good morning" : h >= 14 && h < 21 ? "Good afternoon" : "Good evening"
    : h >= 6 && h < 14 ? "¡Buenos días" : h >= 14 && h < 21 ? "¡Buenas tardes" : "¡Buenas noches";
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
  const t = useT();
  const lang = useLang();
  const dateLocale = useDateLocale();

  const active = (colonies.data ?? []).filter((c) => c.active);
  const current = active.find((c) => c.id === selectedId);

  useEffect(() => {
    if (!colonies.data) return;
    if (!current && active.length === 1) setSelectedColony(active[0]!.id);
  }, [colonies.data, current, active]);

  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const managerView = !!me.data?.isManager;
  const enabled: string[] = (current as any)?.enabled_tabs ?? ["hoy", "turnos", "equipo", "incidencias"];
  const visibleTabs = managerView ? TABS : TABS.filter((tab) => enabled.includes(tab.to.slice(1)));
  useEffect(() => {
    if (!current || !me.data || managerView || visibleTabs.length === 0) return;
    const hidden = TABS.some((tab) => pathname.startsWith(tab.to)) && !visibleTabs.some((tab) => pathname.startsWith(tab.to));
    if (hidden) navigate({ to: visibleTabs[0]!.to, replace: true });
  }, [pathname, current, me.data, managerView, visibleTabs, navigate]);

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
  if (!me.data?.profile) return <CenterMsg title={t("No se pudo cargar tu perfil", "Could not load your profile")} />;
  if (!me.data.profile.active) {
    return (
      <CenterMsg title={t("Cuenta desactivada", "Account deactivated")}>
        <p className="mt-2 text-muted-foreground">
          {t("Habla con la persona administradora de la asociación.", "Please contact the association administrator.")}
        </p>
        <button onClick={signOut} className="mt-6 font-semibold text-primary">
          {t("Cerrar sesión", "Sign out")}
        </button>
      </CenterMsg>
    );
  }
  if (active.length === 0) {
    return (
      <CenterMsg title={t("Aún no tienes colonia", "You have no colony yet")}>
        <p className="mt-2 text-muted-foreground">
          {t("Pide a una persona administradora que te añada a una colonia.", "Ask an administrator to add you to a colony.")}
        </p>
        <button onClick={signOut} className="mt-6 font-semibold text-primary">
          {t("Cerrar sesión", "Sign out")}
        </button>
      </CenterMsg>
    );
  }
  if (!current) {
    return (
      <div className="mx-auto flex min-h-screen max-w-lg flex-col">
        <header className="shadow-header rounded-b-[2rem] bg-primary px-5 pt-8 pb-10 text-primary-foreground">
          <div className="mx-auto mb-6 w-fit rounded-3xl bg-card px-6 py-3 shadow-sm"><img src={logo} alt="Barcelona Gat i Gos" className="h-28 w-auto" /></div>
          <h1 className="text-[2rem] leading-tight font-semibold text-balance">{t("¿Con qué colonia vas hoy?", "Which colony are you visiting today?")}</h1>
          <p className="mt-1 font-semibold opacity-85">{t("Podrás cambiarla cuando quieras.", "You can change it at any time.")}</p>
        </header>
        <main className="-mt-5 flex-1 px-5 pb-10">
          <ColonyList colonies={active} onPick={(id) => setSelectedColony(id)} />
          <button onClick={signOut} className="mt-8 w-full text-center text-sm font-semibold text-muted-foreground">
            {t("Cerrar sesión", "Sign out")}
          </button>
        </main>
      </div>
    );
  }

  const { profile, isAdmin, isManager, user } = me.data;
  const today = format(new Date(), "EEEE d MMMM", { locale: dateLocale });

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
                aria-label={t("Administración", "Administration")}
                title={t("Administración", "Administration")}
                className="grid size-9 place-items-center rounded-full bg-primary-foreground/20 outline-1 -outline-offset-1 outline-primary-foreground/30"
              >
                <Settings className="size-5" />
              </Link>
            )}
            <NotificationsBell userId={user.id} />
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={t("Mi cuenta", "My account")}
                className="grid size-9 place-items-center rounded-full bg-primary-foreground/20 text-[11px] font-extrabold outline-1 -outline-offset-1 outline-primary-foreground/30"
              >
                {initials(profile.name)}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  {profile.name}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {isAdmin ? t("Administrador/a", "Administrator") : isManager ? t("Coordinación", "Coordinator") : t("Voluntario/a", "Volunteer")}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/cuenta">
                    <UserRound /> {t("Mi cuenta", "My account")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={signOut}>
                  <LogOut /> {t("Cerrar sesión", "Sign out")}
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
            <p className="mt-2 font-display text-lg font-semibold">{greetingFor(profile.name, lang === "en")}</p>
          )}
          {current.welcome_message && (
            <p className="mt-2 max-w-md text-sm font-semibold text-primary-foreground/85">{current.welcome_message}</p>
          )}
        </header>

        <main className="-mt-4 flex-1 px-5 pb-32">{children}</main>

        {!hideTabs && (
          <nav className={`shadow-nav fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-lg items-end rounded-t-[1.75rem] bg-card px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ring-1 ring-border ${visibleTabs.length > 1 ? "justify-between" : "justify-center"}`}>
            {visibleTabs.map((tab) => (
              <Link
                key={tab.to}
                to={tab.to}
                className="group flex flex-col items-center gap-1 text-foreground/40"
                activeProps={{ className: "text-primary", "data-active": "true" } as any}
              >
                <tab.icon className="size-6" strokeWidth={2.4} />
                <span className="font-display text-[11px] font-semibold">{lang === "en" ? tab.en : tab.label}</span>
                <span className="h-1 w-6 rounded-full bg-transparent group-data-[active=true]:bg-primary" />
              </Link>
            ))}
          </nav>
        )}

        <Dialog open={picker} onOpenChange={setPicker}>
          <DialogContent className="max-h-[85vh] w-[calc(100%-2rem)] max-w-md flex flex-col overflow-x-hidden overflow-y-auto rounded-3xl border-0 bg-background p-5 sm:rounded-3xl">
            <DialogHeader className="text-left">
              <DialogTitle className="font-display text-2xl">{t("Cambiar de colonia", "Change colony")}</DialogTitle>
              <p className="text-sm text-muted-foreground">
                {t("Elige la colonia con la que quieres trabajar.", "Choose the colony you want to work with.")}
              </p>
            </DialogHeader>
            <ColonyList
              colonies={active}
              selected={current.id}
              here={t("Estás aquí", "You're here")}
              onPick={(id) => {
                setSelectedColony(id);
                setPicker(false);
              }}
            />
            <button
              onClick={() => setPicker(false)}
              className="w-full rounded-2xl py-3 font-semibold text-muted-foreground hover:bg-muted"
            >
              {t("Mantener la actual", "Keep current")}
            </button>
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
