import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useColonyMembers, useIsHidden, useProfileMap, useShiftsRange, type Shift } from "@/lib/queries";
import { findShift, toastWithWhatsApp, waMessages } from "@/lib/whatsapp";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { isoDate, parseIso } from "@/lib/labels";
import { cn } from "@/lib/utils";

const DOT: Record<string, string> = {
  scheduled: "bg-primary",
  covered: "bg-mint",
  needs_replacement: "bg-tomato",
  cancelled: "bg-foreground/20",
};

export function ShiftCalendar() {
  const { colony, userId, isAdmin } = useShell();
  const qc = useQueryClient();
  const nameOf = useProfileMap();
  const request = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("request_replacement", { _shift_id: id });
      if (error) throw error;
    },
    onSuccess: (_, id) => {
      const s = findShift(qc, colony.id, id);
      if (s) toastWithWhatsApp("Solicitud de sustitución enviada", waMessages.replacement(colony.name, s.date, nameOf(s.volunteer_id)));
      else toast.success("Solicitud de sustitución enviada");
      qc.invalidateQueries({ queryKey: ["shifts", colony.id] });
      qc.invalidateQueries({ queryKey: ["shift_changes", colony.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const keep = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("keep_my_shift", { _shift_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Solicitud cancelada. El turno vuelve a estar programado.");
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
  const rangeProgress = useQuery({
    queryKey: ["day_progress_range", colony.id, isoDate(gridStart), isoDate(gridEnd)],
    queryFn: async () => {
      const [t, d] = await Promise.all([
        supabase.from("tasks").select("id").eq("colony_id", colony.id).eq("active", true).eq("frequency", "daily"),
        supabase
          .from("daily_tasks")
          .select("date, task_id")
          .eq("colony_id", colony.id)
          .gte("date", isoDate(gridStart))
          .lte("date", isoDate(gridEnd))
          .eq("completed", true),
      ]);
      const ids = new Set((t.data ?? []).map((x) => x.id));
      const done = new Map<string, number>();
      (d.data ?? []).forEach((r) => {
        if (ids.has(r.task_id)) done.set(r.date, (done.get(r.date) ?? 0) + 1);
      });
      return { total: ids.size, done };
    },
  });
  const visitOf = (s: Shift): "completed" | "present" | undefined => {
    if (s.status === "needs_replacement" || s.status === "cancelled" || !s.arrived_at) return undefined;
    if (!rangeProgress.data) return "present";
    const { total, done } = rangeProgress.data;
    return total > 0 && (done.get(s.date) ?? 0) >= total ? "completed" : "present";
  };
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
                  {list.slice(0, 3).map((s) => {
                    const v = visitOf(s);
                    const dot = v === "completed" ? "bg-mint" : v === "present" ? "bg-sky" : DOT[s.status];
                    return (
                      <span key={s.id} className={cn("size-1.5 rounded-full", key === selected ? "bg-primary-foreground" : dot)} />
                    );
                  })}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-muted-foreground">
          {[
            { label: "Programado", dot: "bg-primary", chip: "bg-primary/10 text-primary" },
            { label: "En la colonia", dot: "bg-sky", chip: "bg-sky/20 text-sky" },
            { label: "Visita completada", dot: "bg-mint", chip: "bg-mint/20 text-mint" },
            { label: "Busca sustituto", dot: "bg-tomato", chip: "bg-tomato/10 text-tomato" },
          ].map((l) => (
            <span key={l.label} className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1", l.chip)}>
              <span className={cn("size-2 rounded-full", l.dot)} />
              {l.label}
            </span>
          ))}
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
            visit={visitOf(s)}
            action={
              <div className="space-y-2">
                {s.date < today || s.volunteer_id !== userId ? null : s.status === "covered" && s.replacement_volunteer_id === userId && s.original_volunteer_id ? (
                  <Button variant="outline" size="lg" className="w-full" disabled={uncover.isPending} onClick={() => uncover.mutate(s.id)}>
                    Cancelar mi sustitución
                  </Button>
                ) : s.status === "scheduled" || s.status === "covered" ? (
                  <Button variant="report" size="lg" className="w-full" disabled={request.isPending} onClick={() => request.mutate(s.id)}>
                    Pedir sustitución
                  </Button>
                ) : null}
                {s.status === "needs_replacement" && s.date >= today && (isAdmin || (s.original_volunteer_id ?? s.volunteer_id) === userId) && (
                  <>
                    <Button variant="outline" size="lg" className="w-full" disabled={keep.isPending} onClick={() => keep.mutate(s.id)}>
                      {s.volunteer_id === userId ? "Mantener mi turno" : "Cancelar solicitud de sustitución"}
                    </Button>
                    <WhatsAppButton text={waMessages.replacement(colony.name, s.date, nameOf(s.original_volunteer_id ?? s.volunteer_id))}>
                      📲 Avisar al grupo de WhatsApp
                    </WhatsAppButton>
                  </>
                )}
                {s.status === "covered" && s.original_volunteer_id && s.date >= today && (isAdmin || s.replacement_volunteer_id === userId) && (
                  <WhatsAppButton text={waMessages.covered(colony.name, s.date, nameOf(s.replacement_volunteer_id ?? s.volunteer_id), nameOf(s.original_volunteer_id))}>
                    📲 Avisar al grupo: turno cubierto
                  </WhatsAppButton>
                )}
                {isAdmin && s.date >= today && <AdminShiftTools shift={s} />}
              </div>
            }
          />
        ))}
        {isAdmin && selected >= today && <AdminAddShift date={selected} />}
      </div>
    </>
  );
}

function useRefresh() {
  const { colony } = useShell();
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["shifts", colony.id] });
    qc.invalidateQueries({ queryKey: ["shift_changes", colony.id] });
  };
}

function MemberSelect({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const { colony } = useShell();
  const members = useColonyMembers(colony.id);
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-11 bg-card"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {(members.data ?? []).filter((p) => p.active && !p.removed).map((p) => (
          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function AdminShiftTools({ shift }: { shift: Shift }) {
  const refresh = useRefresh();
  const [vol, setVol] = useState("");
  const run = useMutation({
    mutationFn: async (patch: Partial<Shift>) => {
      const { error } = await supabase.from("shifts").update(patch).eq("id", shift.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Turno actualizado"); setVol(""); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const reassign = () => {
    if (!vol) { toast.error("Elige un voluntario"); return; }
    if (shift.status === "needs_replacement") {
      run.mutate({ status: "covered", volunteer_id: vol, replacement_volunteer_id: vol, original_volunteer_id: shift.original_volunteer_id ?? shift.volunteer_id });
    } else {
      run.mutate({ volunteer_id: vol, original_volunteer_id: vol, replacement_volunteer_id: null, status: "scheduled", arrived_at: null });
    }
  };
  return (
    <div className="rounded-2xl border border-dashed border-primary/40 p-3 space-y-2">
      <p className="text-xs font-bold uppercase text-muted-foreground">Administración</p>
      {shift.status !== "needs_replacement" && (
        <Button variant="outline" className="w-full" disabled={run.isPending}
          onClick={() => run.mutate({ status: "needs_replacement", original_volunteer_id: shift.volunteer_id, replacement_volunteer_id: null })}>
          Pedir sustituto por este voluntario
        </Button>
      )}
      <div className="flex gap-2">
        <div className="flex-1"><MemberSelect value={vol} onChange={setVol} placeholder={shift.status === "needs_replacement" ? "Asignar sustituto…" : "Cambiar voluntario…"} /></div>
        <Button disabled={run.isPending} onClick={reassign}>Asignar</Button>
      </div>
      <Button variant="ghost" className="w-full text-tomato" disabled={run.isPending}
        onClick={() => { if (confirm("¿Cancelar este turno?")) run.mutate({ status: "cancelled" }); }}>
        Cancelar turno
      </Button>
    </div>
  );
}

function AdminAddShift({ date }: { date: string }) {
  const { colony } = useShell();
  const refresh = useRefresh();
  const [vol, setVol] = useState("");
  const add = useMutation({
    mutationFn: async () => {
      if (!vol) throw new Error("Elige un voluntario");
      const { error } = await supabase.from("shifts").insert({ colony_id: colony.id, date, volunteer_id: vol, original_volunteer_id: vol });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Turno añadido"); setVol(""); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="card-soft p-3 space-y-2">
      <p className="text-sm font-semibold">Añadir turno puntual este día</p>
      <div className="flex gap-2">
        <div className="flex-1"><MemberSelect value={vol} onChange={setVol} placeholder="Elige voluntario…" /></div>
        <Button disabled={add.isPending} onClick={() => add.mutate()}>Añadir</Button>
      </div>
    </div>
  );
}
