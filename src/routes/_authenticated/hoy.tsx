import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { onlineManager, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Cat, Check, ChevronDown, CircleAlert, MapPin, Sun, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Empty, SectionTitle, useShell } from "@/components/AppShell";
import { IncidentCard, IncidentDetailDialog, ReportIncidentDialog } from "@/components/incidents";
import { HandoverNotes } from "@/components/HandoverAndSupplies";
import { InventoryCard } from "@/components/InventoryCard";
import { CatAlerts } from "@/components/CatAlerts";
import { TreatmentsToday } from "@/components/TreatmentsToday";
import { ColonyGuide } from "@/components/ColonyGuide";
import { Button } from "@/components/ui/button";
import { useIncidents, useIsHidden, useProfileMap, useShiftsRange, useTasks, type Incident } from "@/lib/queries";
import { PRIORITY_ORDER, isoDate } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { toastWithWhatsApp, waMessages } from "@/lib/whatsapp";
import { WhatsAppButton } from "@/components/WhatsAppButton";

export const Route = createFileRoute("/_authenticated/hoy")({
  head: () => ({
    meta: [
      { title: "Hoy — Colonias" },
      { name: "description", content: "El turno, las tareas y las incidencias de hoy en tu colonia." },
      { property: "og:title", content: "Hoy — Colonias" },
      { property: "og:description", content: "El turno, las tareas y las incidencias de hoy en tu colonia." },
    ],
  }),
  component: () => (
    <AppShell greet>
      <Today />
    </AppShell>
  ),
});

function Today() {
  const { colony, userId, isAdmin, isManager } = useShell();
  const today = isoDate();
  const monthStart = today.slice(0, 8) + "01";
  const qc = useQueryClient();
  const name = useProfileMap();
  const shifts = useShiftsRange(colony.id, today, today);
  const tasks = useTasks(colony.id);

  const daily = useQuery({
    queryKey: ["daily", colony.id, today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_tasks")
        .select("*")
        .eq("colony_id", colony.id)
        .in("date", [today, monthStart]);
      if (error) throw error;
      return data;
    },
  });

  const toggle = useMutation({
    mutationFn: async ({ taskId, done, date, skipped = false }: { taskId: string; done: boolean; date: string; skipped?: boolean }) => {
      const mark = done || skipped;
      const { error } = await supabase.from("daily_tasks").upsert(
        {
          colony_id: colony.id,
          task_id: taskId,
          date,
          completed: done,
          skipped,
          completed_by: mark ? userId : null,
          completed_at: mark ? new Date().toISOString() : null,
        },
        { onConflict: "task_id,date" },
      );
      if (error) throw error;
    },
    onMutate: ({ taskId, done, date, skipped = false }) => {
      const mark = done || skipped;
      // Optimistic: show the change instantly, even without coverage.
      qc.setQueryData(["daily", colony.id, today], (old: typeof daily.data) => {
        const rest = (old ?? []).filter((d) => !(d.task_id === taskId && d.date === date));
        return [
          ...rest,
          {
            id: `local-${taskId}-${date}`,
            colony_id: colony.id,
            task_id: taskId,
            date,
            completed: done,
            skipped,
            completed_by: mark ? userId : null,
            completed_at: mark ? new Date().toISOString() : null,
          } as NonNullable<typeof daily.data>[number],
        ];
      });
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["daily", colony.id, today] });
      qc.invalidateQueries({ queryKey: ["day_progress", colony.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const undoArrive = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cancel_arrival", { _shift_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast("Llegada anulada.");
      qc.invalidateQueries({ queryKey: ["shifts", colony.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const arrive = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("mark_arrived", { _shift_id: id });
      if (error) throw error;
    },
    onMutate: () => {
      if (!onlineManager.isOnline()) toast("Sin cobertura: tu llegada se enviará al recuperar señal.");
    },
    onSuccess: () => {
      const time = new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
      toastWithWhatsApp("¡Gracias! Los demás ya saben que estás en la colonia.", waMessages.arrived(colony.name, name(userId), time), "📲 Avisar de mi llegada");
      qc.invalidateQueries({ queryKey: ["shifts", colony.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const finish = useMutation({
    mutationFn: async ({ id, reopen }: { id: string; reopen: boolean }) => {
      const { error } = await supabase.rpc("finish_visit", { _shift_id: id, _reopen: reopen });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.reopen ? "Visita reabierta." : "¡Visita completada! Gracias 🐾");
      qc.invalidateQueries({ queryKey: ["shifts", colony.id] });
      qc.invalidateQueries({ queryKey: ["day_progress", colony.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const isHidden = useIsHidden();
  const todayShifts = (shifts.data ?? []).filter(
    (s) => s.status !== "cancelled" && !isHidden(s.volunteer_id) && !isHidden(s.original_volunteer_id) && !isHidden(s.replacement_volunteer_id),
  );
  const activeTasks = (tasks.data ?? []).filter((t) => t.active && t.frequency !== "monthly");
  const monthlyTasks = (tasks.data ?? []).filter((t) => t.active && t.frequency === "monthly");
  const doneMap = new Map((daily.data ?? []).filter((d) => d.date === today).map((d) => [d.task_id, d]));
  const monthMap = new Map((daily.data ?? []).filter((d) => d.date === monthStart).map((d) => [d.task_id, d]));
  const monthDone = monthlyTasks.filter((t) => monthMap.get(t.id)?.completed).length;
  const doneCount = activeTasks.filter((t) => doneMap.get(t.id)?.completed).length;
  const sortedDailyTasks = [...activeTasks].sort(
    (a, b) => Number(!!doneMap.get(a.id)?.completed) - Number(!!doneMap.get(b.id)?.completed),
  );
  const sortedMonthlyTasks = [...monthlyTasks].sort(
    (a, b) => Number(!!monthMap.get(a.id)?.completed) - Number(!!monthMap.get(b.id)?.completed),
  );


  const canDo = todayShifts.some((s) => s.volunteer_id === userId && (s.status === "scheduled" || s.status === "covered"));
  const renderTask = (t: (typeof activeTasks)[number], map: typeof doneMap, date: string) => {
    const d = map.get(t.id);
    const done = !!d?.completed;
    const skipped = !done && !!d?.skipped;
    const can = canDo || isManager;
    return (
      <div key={t.id} className={cn("card-soft flex w-full items-center gap-2 pr-2", (done || skipped) && "opacity-75")}>
        <button
          disabled={!can}
          onClick={() => toggle.mutate({ taskId: t.id, done: !done, date })}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-3 pl-4 text-left transition-transform active:translate-y-0.5 disabled:cursor-default disabled:active:translate-y-0",
            done || skipped ? "py-2" : "py-3.5",
          )}
        >
          <span
            className={cn(
              "grid size-7 shrink-0 place-items-center rounded-full transition-colors",
              done ? "bg-mint text-mint-foreground" : skipped ? "bg-tomato text-primary-foreground" : "border-2 border-foreground/15",
            )}
          >
            {done && <Check className="size-4" strokeWidth={3.5} />}
            {skipped && <X className="size-4" strokeWidth={3.5} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className={cn("font-semibold", done && "text-foreground/40 line-through")}>{t.name}</span>
            {skipped && <span className="ml-2 text-xs font-bold text-tomato">No realizada</span>}
            {(done || skipped) && d?.completed_by && !isHidden(d.completed_by) && <span className="ml-2 text-xs text-muted-foreground">· {name(d.completed_by)}</span>}
          </span>
        </button>
        {can && !done && (
          <button
            type="button"
            aria-label={skipped ? "Quitar «No realizada»" : "Marcar como no realizada"}
            title={skipped ? "Quitar «No realizada»" : "No se pudo hacer"}
            onClick={() => toggle.mutate({ taskId: t.id, done: false, skipped: !skipped, date })}
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-full transition-colors",
              skipped ? "bg-tomato/15 text-tomato" : "text-muted-foreground hover:bg-secondary",
            )}
          >
            <X className="size-4" />
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      {true && (
        <section className="card-soft mb-3 space-y-1.5 p-4">
          {colony.address && (
            <p className="flex items-center gap-2 font-semibold"><MapPin className="size-5 shrink-0 text-primary" />{colony.address}</p>
          )}
          <Link to="/gatos" className="flex items-center gap-2 font-semibold">
            <Cat className="size-5 shrink-0 text-primary" />
            {colony.cat_count != null ? `${colony.cat_count} ${colony.cat_count === 1 ? "gato" : "gatos"}` : "Gatos"}
            <span className="ml-1 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">Ver fichas ›</span>
          </Link>
          {colony.description && <p className="text-sm text-muted-foreground">{colony.description}</p>}
        </section>
      )}
      <CatAlerts colonyId={colony.id} />
      <section className="space-y-3">
        {todayShifts.length === 0 ? (
          <div className="card-soft shadow-chunky flex items-center gap-4 p-4">
            <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-secondary">
              <Sun className="size-7 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-semibold text-muted-foreground">Turno de hoy</p>
              <p className="font-display text-lg font-semibold">Nadie asignado todavía</p>
            </div>
          </div>
        ) : (
          <div className="card-soft shadow-chunky p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <Sun className="size-5 text-mint" strokeWidth={2.4} />
              Turno de hoy{todayShifts.length > 1 && ` · ${todayShifts.length} voluntarios`}
            </p>
            <div className="divide-y divide-foreground/10">
              {todayShifts.map((s) => {
                const completedAt = (s as typeof s & { completed_at?: string | null }).completed_at;
                const allDailyDone = !!completedAt;
                const hm = (x: string) => new Date(x).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
                const visitState = !s.arrived_at
                  ? { label: "Aún no ha llegado", tone: "bg-tomato/15 text-tomato", icon: CircleAlert }
                  : allDailyDone
                    ? { label: "Visita completada", tone: "bg-mint/20 text-mint", icon: Check }
                    : { label: "Está en la colonia", tone: "bg-sky/20 text-sky", icon: Sun };
                const VisitIcon = visitState.icon;
                const needs = s.status === "needs_replacement";
                const canAct = s.volunteer_id === userId || isManager;
                return (
                  <div key={s.id} className={cn("py-2.5 first:pt-0 last:pb-0", needs && "-mx-2 rounded-xl border-2 border-tomato bg-tomato/10 px-2 py-2.5")}>
                    <p className="truncate font-display text-lg leading-tight font-semibold">
                      {needs ? `${name(s.original_volunteer_id ?? s.volunteer_id)} · busca sustituto` : name(s.volunteer_id)}
                      {s.volunteer_id === userId && !needs && <span className="ml-2 text-sm text-muted-foreground">(tú)</span>}
                    </p>
                    {!needs && (
                      <span className={cn("mt-1 mr-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold", visitState.tone)}>
                        <VisitIcon className="size-3.5" /> {visitState.label}
                        {s.arrived_at && !completedAt && ` · desde las ${hm(s.arrived_at)}`}
                        {s.arrived_at && completedAt && ` · de ${hm(s.arrived_at)} a ${hm(completedAt)}`}
                      </span>
                    )}
                    {s.status === "covered" && s.original_volunteer_id && s.original_volunteer_id !== s.volunteer_id && (
                      <span className="mt-1 inline-block rounded-full bg-mint/20 px-2.5 py-0.5 text-xs font-bold text-mint">
                        Sustitución · sustituye a {name(s.original_volunteer_id)}
                      </span>
                    )}
                    {!s.arrived_at && canAct && !needs && s.volunteer_id && (
                      <div>
                        <Button size="sm" variant={s.volunteer_id === userId ? "mint" : "outline"} className="mt-2" disabled={arrive.isPending} onClick={() => arrive.mutate(s.id)}>
                          {s.volunteer_id === userId ? "He llegado a la colonia" : `Registrar llegada de ${name(s.volunteer_id)}`}
                        </Button>
                      </div>
                    )}
                    {s.arrived_at && canAct && !completedAt && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <WhatsAppButton size="sm" text={waMessages.arrived(colony.name, name(s.volunteer_id), hm(s.arrived_at))}>
                          📲 Avisar llegada en WhatsApp
                        </WhatsAppButton>
                        <Button size="sm" variant="mint" disabled={finish.isPending} onClick={() => finish.mutate({ id: s.id, reopen: false })}>
                          <Check className="size-4" /> Terminar visita
                        </Button>
                      </div>
                    )}
                    {s.arrived_at && canAct && !completedAt && (
                      <button
                        type="button"
                        className="mt-2 block text-xs font-semibold text-muted-foreground underline"
                        disabled={undoArrive.isPending}
                        onClick={() => {
                          if (confirm("¿Quieres anular la marca de llegada?")) undoArrive.mutate(s.id);
                        }}
                      >
                        ¿Pulsaste por error? Deshacer llegada
                      </button>
                    )}
                    {s.arrived_at && canAct && completedAt && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <WhatsAppButton
                          size="sm"
                          text={waMessages.recap(
                            colony.name, today, name(s.volunteer_id), hm(s.arrived_at), hm(completedAt),
                            activeTasks.filter((t) => doneMap.get(t.id)?.completed).map((t) => t.name),
                            activeTasks.filter((t) => !doneMap.get(t.id)?.completed && !doneMap.get(t.id)?.skipped).map((t) => t.name),
                            activeTasks.filter((t) => !doneMap.get(t.id)?.completed && doneMap.get(t.id)?.skipped).map((t) => t.name),
                          )}
                        >
                          📲 Enviar resumen de tareas por WhatsApp
                        </WhatsAppButton>
                        <button type="button" className="text-xs font-semibold text-muted-foreground underline" disabled={finish.isPending} onClick={() => finish.mutate({ id: s.id, reopen: true })}>
                          Reabrir visita
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <HandoverNotes colonyId={colony.id} userId={userId} isAdmin={isAdmin} />


      <FoldSection
        title="Tareas de hoy"
        defaultOpen
        badge={
          <span className="rounded-full bg-mint/15 px-3 py-1 font-display text-sm font-semibold text-mint">
            {doneCount}/{activeTasks.length}
          </span>
        }
      >
        {!canDo && activeTasks.length + monthlyTasks.length > 0 && (
          <p className="mb-2 text-sm font-semibold text-muted-foreground">Solo la persona de turno hoy puede marcar las tareas.</p>
        )}
        <div className="space-y-3">
          {activeTasks.length === 0 && <Empty>No hay tareas configuradas.</Empty>}
          {sortedDailyTasks.map((t) => renderTask(t, doneMap, today))}
        </div>
      </FoldSection>

      {monthlyTasks.length > 0 && (
        <FoldSection
          title="Tareas del mes"
          badge={
            <span className="rounded-full bg-sky/15 px-3 py-1 font-display text-sm font-semibold text-sky">
              {monthDone}/{monthlyTasks.length}
            </span>
          }
        >
          <div className="space-y-3">{sortedMonthlyTasks.map((t) => renderTask(t, monthMap, monthStart))}</div>
        </FoldSection>
      )}

      <TreatmentsToday colonyId={colony.id} today={today} userId={userId} canDo={canDo || isManager} />

      <ColonyGuide colonyId={colony.id} guide={colony.guide} canEdit={isManager} />

      <InventoryCard colonyId={colony.id} colonyName={colony.name} />

    </>
  );
}

function FoldSection({ title, badge, defaultOpen = false, children }: { title: string; badge?: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="card-soft mt-6 p-4">
      <button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => setOpen((v) => !v)}>
        <span className="flex-1 font-display text-lg font-semibold">{title}</span>
        {badge}
        <ChevronDown className={"size-5 transition-transform " + (open ? "rotate-180" : "")} />
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  );
}
