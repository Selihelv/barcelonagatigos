import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { es } from "date-fns/locale";
import { Check, CircleAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Empty, SectionTitle, useShell } from "@/components/AppShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useProfileMap, useShiftsRange, useTasks } from "@/lib/queries";
import { isoDate, parseIso } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { ColonyAlertsHistory } from "@/components/ColonyAlerts";

export function AdminHistory() {
  const { colony } = useShell();
  const name = useProfileMap();
  const yesterday = isoDate(addDays(new Date(), -1));
  const [from, setFrom] = useState(isoDate(addDays(new Date(), -30)));
  const [to, setTo] = useState(yesterday);
  const shifts = useShiftsRange(colony.id, from, to);
  const tasks = useTasks(colony.id);
  const done = useQuery({
    queryKey: ["daily_history", colony.id, from, to],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_tasks")
        .select("*")
        .eq("colony_id", colony.id)
        .or("completed.eq.true,skipped.eq.true")
        .gte("date", from.slice(0, 8) + "01")
        .lte("date", to);
      if (error) throw error;
      return data;
    },
  });

  const taskName = new Map((tasks.data ?? []).map((t) => [t.id, t]));
  const dailyCount = (tasks.data ?? []).filter((t) => t.active && t.frequency !== "monthly").length;
  const days = new Map<string, { shifts: NonNullable<typeof shifts.data>; done: NonNullable<typeof done.data> }>();
  const get = (d: string) => days.get(d) ?? (days.set(d, { shifts: [], done: [] }), days.get(d)!);
  (shifts.data ?? []).filter((s) => s.status !== "cancelled").forEach((s) => get(s.date).shifts.push(s));
  (done.data ?? []).forEach((d) => {
    // monthly tasks are stored on the 1st: place them on the day they were completed
    const day = taskName.get(d.task_id)?.frequency === "monthly" && d.completed_at ? isoDate(new Date(d.completed_at)) : d.date;
    if (day >= from && day <= to) get(day).done.push(d);
  });
  const sorted = [...days.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label>Desde</Label>
          <Input type="date" className="h-11 bg-card" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>Hasta</Label>
          <Input type="date" className="h-11 bg-card" value={to} min={from} max={isoDate()} onChange={(e) => e.target.value && setTo(e.target.value)} />
        </div>
      </div>
      <SectionTitle>Avisos de coordinación resueltos</SectionTitle>
      <ColonyAlertsHistory colonyId={colony.id} />
      <SectionTitle>Historial de {colony.name}</SectionTitle>
      <div className="space-y-3">
        {sorted.length === 0 && <Empty>No hay registros en estas fechas.</Empty>}
        {sorted.map(([day, info]) => {
          const dailyDone = info.done.filter((d) => d.completed && taskName.get(d.task_id)?.frequency !== "monthly").length;
          return (
            <div key={day} className="card-soft p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display font-semibold capitalize">{format(parseIso(day), "EEEE d MMM yyyy", { locale: es })}</p>
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", dailyCount > 0 && dailyDone >= dailyCount ? "bg-mint/20 text-mint" : "bg-secondary text-muted-foreground")}>
                  {dailyDone}/{dailyCount} tareas
                </span>
              </div>
              <div className="mt-2 space-y-1">
                {info.shifts.length === 0 && <p className="text-sm text-muted-foreground">Sin turno asignado</p>}
                {info.shifts.map((s) => (
                  <p key={s.id} className="flex items-center gap-2 text-sm font-semibold">
                    {s.arrived_at ? <Check className="size-4 text-mint" /> : <CircleAlert className="size-4 text-tomato" />}
                    {s.status === "needs_replacement" ? `${name(s.original_volunteer_id ?? s.volunteer_id)} (sin sustituto)` : name(s.volunteer_id)}
                    <span className="font-normal text-muted-foreground">
                      {s.arrived_at
                        ? `llegó a las ${new Date(s.arrived_at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`
                        : "no registró llegada"}
                      {s.status === "covered" && s.original_volunteer_id && s.original_volunteer_id !== s.volunteer_id && ` · sustituyó a ${name(s.original_volunteer_id)}`}
                    </span>
                  </p>
                ))}
              </div>
              {info.done.length > 0 && (
                <ul className="mt-2 space-y-0.5 border-t border-foreground/10 pt-2 text-sm">
                  {info.done.map((d) => (
                    <li key={d.id} className={cn(!d.completed && "text-tomato")}>
                      {d.completed ? "✓" : "✕"} {taskName.get(d.task_id)?.name ?? "Tarea"}
                      {taskName.get(d.task_id)?.frequency === "monthly" && " (mensual)"}
                      {!d.completed && " (no realizada)"}
                      <span className="text-muted-foreground"> · {name(d.completed_by)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
