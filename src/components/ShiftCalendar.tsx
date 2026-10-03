import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { es } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Empty, SectionTitle, useShell } from "@/components/AppShell";
import { ShiftCard } from "@/components/shifts";
import { useIsHidden, useShiftsRange } from "@/lib/queries";
import { isoDate, parseIso } from "@/lib/labels";
import { cn } from "@/lib/utils";

const DOT: Record<string, string> = {
  scheduled: "bg-primary",
  covered: "bg-mint",
  needs_replacement: "bg-tomato",
  cancelled: "bg-foreground/20",
};

export function ShiftCalendar() {
  const { colony, userId } = useShell();
  const qc = useQueryClient();
  const request = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("request_replacement", { _shift_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Solicitud de sustitución enviada");
      qc.invalidateQueries({ queryKey: ["shifts", colony.id] });
      qc.invalidateQueries({ queryKey: ["shift_changes", colony.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const uncover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("uncover_shift", { _shift_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Sustitución cancelada. El turno vuelve a su voluntario original.");
      qc.invalidateQueries({ queryKey: ["shifts", colony.id] });
      qc.invalidateQueries({ queryKey: ["shift_changes", colony.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState(isoDate());
  const gridStart = startOfWeek(month, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const shifts = useShiftsRange(colony.id, isoDate(gridStart), isoDate(gridEnd));
  const byDay = new Map<string, typeof shifts.data>();
  const isHidden = useIsHidden();
  (shifts.data ?? [])
    .filter((s) => s.status !== "cancelled" && !isHidden(s.volunteer_id) && !isHidden(s.original_volunteer_id) && !isHidden(s.replacement_volunteer_id))
    .forEach((s) => byDay.set(s.date, [...(byDay.get(s.date) ?? []), s]));
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
  const today = isoDate();
  const dayShifts = byDay.get(selected) ?? [];

  return (
    <>
      <div className="card-soft shadow-chunky p-4">
        <div className="mb-3 flex items-center justify-between">
          <button aria-label="Mes anterior" onClick={() => setMonth((m) => addMonths(m, -1))} className="grid size-10 place-items-center rounded-full bg-secondary">
            <ChevronLeft className="size-5" />
          </button>
          <p className="font-display text-lg font-semibold capitalize">{format(month, "MMMM yyyy", { locale: es })}</p>
          <button aria-label="Mes siguiente" onClick={() => setMonth((m) => addMonths(m, 1))} className="grid size-10 place-items-center rounded-full bg-secondary">
            <ChevronRight className="size-5" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted-foreground">
          {["L", "M", "X", "J", "V", "S", "D"].map((d) => (
            <div key={d} className="py-1">{d}</div>
          ))}
          {days.map((d) => {
            const key = isoDate(d);
            const list = byDay.get(key) ?? [];
            return (
              <button
                key={key}
                onClick={() => setSelected(key)}
                className={cn(
                  "flex aspect-square flex-col items-center justify-center gap-1 rounded-xl font-display text-sm font-semibold transition-colors",
                  !isSameMonth(d, month) && "opacity-30",
                  key === today && "ring-2 ring-primary",
                  key === selected ? "bg-primary text-primary-foreground" : "text-foreground",
                )}
              >
                {format(d, "d")}
                <span className="flex h-1.5 gap-0.5">
                  {list.slice(0, 3).map((s) => (
                    <span key={s.id} className={cn("size-1.5 rounded-full", key === selected ? "bg-primary-foreground" : DOT[s.status])} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-muted-foreground">
          <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-primary" />Programado</span>
          <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-mint" />Sustituido</span>
          <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-tomato" />Busca sustituto</span>
        </div>
      </div>

      <SectionTitle>
        <span className="capitalize">{format(parseIso(selected), "EEEE d 'de' MMMM", { locale: es })}</span>
      </SectionTitle>
      <div className="space-y-3">
        {dayShifts.length === 0 && <Empty>No hay turnos este día.</Empty>}
        {dayShifts.map((s) => (
          <ShiftCard
            key={s.id}
            shift={s}
            showCalendarReplacement
            action={
              s.date < today || s.volunteer_id !== userId ? undefined : s.status === "covered" && s.replacement_volunteer_id === userId && s.original_volunteer_id ? (
                <Button variant="outline" size="lg" className="w-full" disabled={uncover.isPending} onClick={() => uncover.mutate(s.id)}>
                  Cancelar mi sustitución
                </Button>
              ) : s.status === "scheduled" || s.status === "covered" ? (
                <Button variant="report" size="lg" className="w-full" disabled={request.isPending} onClick={() => request.mutate(s.id)}>
                  Pedir sustitución
                </Button>
              ) : undefined
            }
          />
        ))}
      </div>
    </>
  );
}
