import { useState } from "react";
import { useT, useLabels, useDateLocale, useLang, setLang } from "@/lib/i18n";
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
  scheduled: "bg-mint",
  covered: "bg-mint",
  needs_replacement: "bg-sun",
  cancelled: "bg-foreground/20",
};

export function ShiftCalendar() {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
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
      if (s) toastWithWhatsApp(tr("Solicitud de sustitución enviada", "Cover request sent"), waMessages.replacement(colony.name, s.date, nameOf(s.volunteer_id)));
      else toast.success(tr("Solicitud de sustitución enviada", "Cover request sent"));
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
      toast.success(tr("Solicitud cancelada. El turno vuelve a estar programado.", "Request cancelled. The shift is scheduled again."));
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
      toast.success(tr("Sustitución cancelada. El turno vuelve a su voluntario original.", "Cover cancelled. The shift returns to the original volunteer."));
      qc.invalidateQueries({ queryKey: ["shifts", colony.id] });
      qc.invalidateQueries({ queryKey: ["shift_changes", colony.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const claim = useMutation({
    mutationFn: async (date: string) => {
      const { error } = await supabase.rpc("claim_day", { _colony_id: colony.id, _date: date });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(tr("¡Gracias! Te has apuntado a este día.", "Thanks! You've signed up for this day."));
      qc.invalidateQueries({ queryKey: ["shifts", colony.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const cover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cover_shift", { _shift_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(tr("¡Gracias! Cubres este turno.", "Thanks! You're covering this shift."));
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
    return (s as Shift & { completed_at?: string | null }).completed_at ? "completed" : "present";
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
  const dayState = (key: string): "empty" | "need" | undefined => {
    if (key < today || shifts.isLoading) return undefined;
    const list = byDay.get(key) ?? [];
    if (list.length === 0) return "empty";
    if (!list.some((s) => s.status === "scheduled" || s.status === "covered")) return "need";
    return undefined;
  };
  const selState = dayState(selected);
  const selLabel = format(parseIso(selected), tr("EEEE d 'de' MMMM", "EEEE d MMMM"), { locale: dl });

  return (
    <>
      <div className="card-soft shadow-chunky p-4">
        <div className="mb-3 flex items-center justify-between">
          <button aria-label={tr("Mes anterior", "Previous month")} onClick={() => setMonth((m) => addMonths(m, -1))} className="grid size-10 place-items-center rounded-full bg-secondary">
            <ChevronLeft className="size-5" />
          </button>
          <p className="font-display text-lg font-semibold capitalize">{format(month, "MMMM yyyy", { locale: dl })}</p>
          <button aria-label={tr("Mes siguiente", "Next month")} onClick={() => setMonth((m) => addMonths(m, 1))} className="grid size-10 place-items-center rounded-full bg-secondary">
            <ChevronRight className="size-5" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted-foreground">
          {(tr("L,M,X,J,V,S,D", "M,T,W,T,F,S,S")).split(",").map((d, i) => (
            <div key={i} className="py-1">{d}</div>
          ))}
          {days.map((d) => {
            const key = isoDate(d);
            const list = byDay.get(key) ?? [];
            const st = isSameMonth(d, month) ? dayState(key) : undefined;
            return (
              <button
                key={key}
                onClick={() => setSelected(key)}
                className={cn(
                  "flex aspect-square flex-col items-center justify-center gap-1 rounded-xl font-display text-sm font-semibold transition-colors",
                  !isSameMonth(d, month) && "opacity-30",
                  "text-foreground",
                  st === "empty" && "bg-tomato/15 text-tomato border-2 border-dashed border-tomato/60",
                  st === "need" && "bg-sun/30 border-2 border-sun",
                  key === today && "underline decoration-2 underline-offset-2 decoration-primary",
                  key === selected && "ring-[3px] ring-foreground ring-offset-1 ring-offset-card",
                )}
              >
                {format(d, "d")}
                {st === "empty" && list.length === 0 && <span className="text-[10px] leading-none">⚠️</span>}
                <span className="flex h-1.5 gap-0.5">
                  {list.slice(0, 3).map((s) => {
                    const v = visitOf(s);
                    const dot = v === "completed" ? "bg-mint" : v === "present" ? "bg-sky" : DOT[s.status];
                    return (
                      <span key={s.id} className={cn("size-1.5 rounded-full", dot)} />
                    );
                  })}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-muted-foreground">
          {[
            { label: tr("Cubierto", "Covered"), dot: "bg-mint", chip: "bg-mint/20 text-foreground" },
            { label: tr("En la colonia", "At the colony"), dot: "bg-sky", chip: "bg-sky/20 text-foreground" },
            { label: tr("Busca sustituto", "Needs cover"), dot: "bg-sun", chip: "bg-sun/30 text-foreground" },
            { label: tr("Sin cubrir", "Uncovered"), dot: "bg-tomato", chip: "bg-tomato/15 text-tomato" },
          ].map((l) => (
            <span key={l.label} className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1", l.chip)}>
              <span className={cn("size-2 rounded-full", l.dot)} />
              {l.label}
            </span>
          ))}
        </div>
      </div>

      <SectionTitle>
        <span className="capitalize">{selLabel}</span>
      </SectionTitle>
      <div className="space-y-3">
        {selState === "empty" && (
          <div className="rounded-3xl border-2 border-dashed border-tomato/60 bg-tomato/10 p-4 space-y-3">
            <p className="font-display text-lg font-semibold text-tomato">⚠️ {tr("Día sin cubrir", "Uncovered day")}</p>
            <p className="text-sm">{tr("No hay ningún voluntario para este día. ¿Puedes ir tú?", "No volunteer for this day yet. Can you go?")}</p>
            <Button size="lg" className="w-full" disabled={claim.isPending} onClick={() => claim.mutate(selected)}>
              🐾 {tr("Apuntarme a este día", "Sign me up for this day")}
            </Button>
            <WhatsAppButton text={tr(`⚠️ ¡Atención! El ${selLabel} no hay nadie para ir a la colonia ${colony.name}. ¿Alguien puede? Apúntate en la app 🐾`, `⚠️ Heads up! On ${selLabel} nobody is going to the ${colony.name} colony. Can anyone go? Sign up in the app 🐾`)}>
              📲 {tr("Avisar al grupo de WhatsApp", "Notify WhatsApp group")}
            </WhatsAppButton>
          </div>
        )}
        {dayShifts.length === 0 && selState !== "empty" && <Empty>{tr("No hay turnos este día.", "No shifts this day.")}</Empty>}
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
                    {tr("Cancelar mi sustitución", "Cancel my cover")}
                  </Button>
                ) : s.status === "scheduled" || s.status === "covered" ? (
                  <Button variant="report" size="lg" className="w-full" disabled={request.isPending} onClick={() => request.mutate(s.id)}>
                    {tr("Pedir sustitución", "Request cover")}
                  </Button>
                ) : null}
                {s.status === "needs_replacement" && s.date >= today && (s.original_volunteer_id ?? s.volunteer_id) !== userId && (
                  <Button size="lg" className="w-full" disabled={cover.isPending} onClick={() => cover.mutate(s.id)}>
                    🐾 {tr("Me ofrezco para cubrirlo", "I'll cover it")}
                  </Button>
                )}
                {s.status === "needs_replacement" && s.date >= today && (isAdmin || (s.original_volunteer_id ?? s.volunteer_id) === userId) && (
                  <>
                    <Button variant="outline" size="lg" className="w-full" disabled={keep.isPending} onClick={() => keep.mutate(s.id)}>
                      {s.volunteer_id === userId ? tr("Mantener mi turno", "Keep my shift") : tr("Cancelar solicitud de sustitución", "Cancel cover request")}
                    </Button>
                    <WhatsAppButton text={waMessages.replacement(colony.name, s.date, nameOf(s.original_volunteer_id ?? s.volunteer_id))}>
                      📲 {tr("Avisar al grupo de WhatsApp", "Notify WhatsApp group")}
                    </WhatsAppButton>
                  </>
                )}
                {s.status === "covered" && s.original_volunteer_id && s.date >= today && (isAdmin || s.replacement_volunteer_id === userId) && (
                  <WhatsAppButton text={waMessages.covered(colony.name, s.date, nameOf(s.replacement_volunteer_id ?? s.volunteer_id), nameOf(s.original_volunteer_id))}>
                    📲 {tr("Avisar al grupo: turno cubierto", "Notify group: shift covered")}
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
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const refresh = useRefresh();
  const [vol, setVol] = useState("");
  const run = useMutation({
    mutationFn: async (patch: Partial<Shift>) => {
      const { error } = await supabase.from("shifts").update(patch).eq("id", shift.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success(tr("Turno actualizado", "Shift updated")); setVol(""); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const reassign = () => {
    if (!vol) { toast.error(tr("Elige un voluntario", "Choose a volunteer")); return; }
    if (shift.status === "needs_replacement") {
      run.mutate({ status: "covered", volunteer_id: vol, replacement_volunteer_id: vol, original_volunteer_id: shift.original_volunteer_id ?? shift.volunteer_id });
    } else {
      run.mutate({ volunteer_id: vol, original_volunteer_id: vol, replacement_volunteer_id: null, status: "scheduled", arrived_at: null });
    }
  };
  return (
    <div className="rounded-2xl border border-dashed border-primary/40 p-3 space-y-2">
      <p className="text-xs font-bold uppercase text-muted-foreground">{tr("Administración", "Administration")}</p>
      {shift.status !== "needs_replacement" && (
        <Button variant="outline" className="w-full" disabled={run.isPending}
          onClick={() => run.mutate({ status: "needs_replacement", original_volunteer_id: shift.volunteer_id, replacement_volunteer_id: null })}>
          {tr("Pedir sustituto por este voluntario", "Request cover for this volunteer")}
        </Button>
      )}
      <div className="flex gap-2">
        <div className="flex-1"><MemberSelect value={vol} onChange={setVol} placeholder={shift.status === "needs_replacement" ? tr("Asignar sustituto…", "Assign cover…") : tr("Cambiar voluntario…", "Change volunteer…")} /></div>
        <Button disabled={run.isPending} onClick={reassign}>{tr("Asignar", "Assign")}</Button>
      </div>
      <Button variant="ghost" className="w-full text-tomato" disabled={run.isPending}
        onClick={() => { if (confirm(tr("¿Cancelar este turno?", "Cancel this shift?"))) run.mutate({ status: "cancelled" }); }}>
        {tr("Cancelar turno", "Cancel shift")}
      </Button>
    </div>
  );
}

function AdminAddShift({ date }: { date: string }) {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const { colony } = useShell();
  const refresh = useRefresh();
  const [vol, setVol] = useState("");
  const add = useMutation({
    mutationFn: async () => {
      if (!vol) throw new Error(tr("Elige un voluntario", "Choose a volunteer"));
      const { error } = await supabase.from("shifts").insert({ colony_id: colony.id, date, volunteer_id: vol, original_volunteer_id: vol });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(tr("Turno añadido", "Shift added")); setVol(""); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="card-soft p-3 space-y-2">
      <p className="text-sm font-semibold">{tr("Añadir turno puntual este día", "Add a one-off shift this day")}</p>
      <div className="flex gap-2">
        <div className="flex-1"><MemberSelect value={vol} onChange={setVol} placeholder={tr("Elige voluntario…", "Choose volunteer…")} /></div>
        <Button disabled={add.isPending} onClick={() => add.mutate()}>{tr("Añadir", "Add")}</Button>
      </div>
    </div>
  );
}
