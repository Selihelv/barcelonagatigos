import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { addDays, format } from "date-fns";
import { es } from "date-fns/locale";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Empty, SectionTitle, useShell } from "@/components/AppShell";
import { IncidentCard, IncidentDetailDialog } from "@/components/incidents";
import { ShiftCard } from "@/components/shifts";
import { AdminHistory } from "@/components/AdminHistory";
import { Reports } from "@/components/Reports";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  useColonies,
  useColonyMembers,
  useIncidents,
  useProfileMap,
  useProfiles,
  useShiftChanges,
  useShiftsRange,
  useTasks,
  type Colony,
  type Incident,
  type Profile,
  type Shift,
  type Task,
} from "@/lib/queries";
import { activateVolunteer, createVolunteer, deleteUser, listRoles, setUserRole } from "@/lib/admin.functions";
import { CATEGORY_LABEL, CHANGE_LABEL, PRIORITY_LABEL, STATUS_LABEL, WEEKDAYS, isoDate } from "@/lib/labels";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Administración — Colonias" },
      { name: "description", content: "Gestiona colonias, voluntarios, turnos, tareas e incidencias." },
      { property: "og:title", content: "Administración — Colonias" },
      { property: "og:description", content: "Gestiona colonias, voluntarios, turnos, tareas e incidencias." },
    ],
  }),
  component: () => (
    <AppShell eyebrow="Administración">
      <Admin />
    </AppShell>
  ),
});

const field = "h-11 bg-card";

function useErr() {
  return (e: Error) => toast.error(e.message);
}

function Admin() {
  const { isAdmin, isManager } = useShell();
  if (!isManager) {
    return (
      <div className="card-soft p-6 text-center">
        <p className="font-display text-xl font-semibold">Solo para administración y coordinación</p>
        <Link to="/hoy" className="mt-3 inline-block font-semibold text-primary">Volver a Hoy</Link>
      </div>
    );
  }
  const tabs = isAdmin ? ["incidencias", "tareas", "historial", "informes", "voluntarios", "colonias"] : ["incidencias", "historial", "informes", "voluntarios", "colonias"];
  return (
    <>
      <Link to="/hoy" className="card-soft mb-4 inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold">
        <ArrowLeft className="size-4" /> Volver
      </Link>
      <Tabs defaultValue="incidencias">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl bg-secondary p-1">
          {tabs.map((t) => (
            <TabsTrigger key={t} value={t} className="rounded-xl font-display capitalize data-[state=active]:bg-card">
              {t}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="incidencias"><AdminIncidents /></TabsContent>
        <TabsContent value="historial"><AdminHistory /></TabsContent>
        <TabsContent value="informes"><Reports /></TabsContent>
        {isAdmin && <TabsContent value="tareas"><AdminTasks /></TabsContent>}
        <TabsContent value="voluntarios"><AdminVolunteers /></TabsContent>
        <TabsContent value="colonias"><AdminColonies /></TabsContent>
      </Tabs>
    </>
  );
}

/* ---------------- Incidencias ---------------- */
function AdminIncidents() {
  const { colony } = useShell();
  const inc = useIncidents(colony.id);
  const [status, setStatus] = useState("open");
  const [priority, setPriority] = useState("all");
  const [category, setCategory] = useState("all");
  const [detail, setDetail] = useState<Incident | null>(null);
  const list = (inc.data ?? []).filter(
    (i) =>
      (status === "all" || (status === "open" ? i.status !== "resolved" : i.status === status)) &&
      (priority === "all" || i.priority === priority) &&
      (category === "all" || i.category === category),
  );
  return (
    <>
      <p className="mt-4 text-sm text-muted-foreground">Colonia: <b>{colony.name}</b></p>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className={field}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="open">Abiertas</SelectItem>
            <SelectItem value="all">Todos los estados</SelectItem>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={priority} onValueChange={setPriority}>
          <SelectTrigger className={field}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las prioridades</SelectItem>
            {Object.entries(PRIORITY_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className={field}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las categorías</SelectItem>
            {Object.entries(CATEGORY_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="mt-4 space-y-3">
        {list.length === 0 && <Empty>No hay incidencias con estos filtros.</Empty>}
        {list.map((i) => <IncidentCard key={i.id} incident={i} onClick={() => setDetail(i)} />)}
      </div>
      <IncidentDetailDialog incident={detail} onClose={() => setDetail(null)} isAdmin />
    </>
  );
}

/* ---------------- Turnos ---------------- */
function AdminShifts() {
  const { colony } = useShell();
  const from = isoDate(addDays(new Date(), -14));
  const to = isoDate(addDays(new Date(), 90));
  const shifts = useShiftsRange(colony.id, from, to);
  const changes = useShiftChanges(colony.id, 40);
  const name = useProfileMap();
  const [edit, setEdit] = useState<Partial<Shift> | null>(null);
  return (
    <>
      <div className="mt-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Colonia: <b>{colony.name}</b></p>
        <Button onClick={() => setEdit({})}>
          <Plus /> Nuevo turno
        </Button>
      </div>
      <div className="mt-4 space-y-3">
        {(shifts.data ?? []).length === 0 && <Empty>No hay turnos.</Empty>}
        {(shifts.data ?? []).map((s) => (
          <ShiftCard
            key={s.id}
            shift={s}
            showDate
            action={<Button variant="outline" size="sm" onClick={() => setEdit(s)}><Pencil /> Editar</Button>}
          />
        ))}
      </div>
      <SectionTitle>Historial de cambios</SectionTitle>
      <div className="card-soft divide-y divide-border text-sm">
        {(changes.data ?? []).map((c: any) => (
          <div key={c.id} className="p-3">
            <b>{CHANGE_LABEL[c.action] ?? c.action}</b>
            {c.shifts && <span className="text-muted-foreground"> · {c.shifts.date}</span>}
            <p className="text-muted-foreground">
              {name(c.original_volunteer_id)}
              {c.replacement_volunteer_id && ` → ${name(c.replacement_volunteer_id)}`} · por {name(c.changed_by)} · {format(new Date(c.changed_at), "dd/MM HH:mm")}
            </p>
          </div>
        ))}
      </div>
      {edit && <ShiftDialog shift={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function ShiftDialog({ shift, onClose }: { shift: Partial<Shift>; onClose: () => void }) {
  const { colony } = useShell();
  const qc = useQueryClient();
  const members = useColonyMembers(colony.id);
  const [date, setDate] = useState(shift.date ?? isoDate());
  const [vol, setVol] = useState(shift.volunteer_id ?? "none");
  const [day, setDay] = useState("none");
  const onError = useErr();
  const done = () => {
    qc.invalidateQueries({ queryKey: ["shifts", colony.id] });
    qc.invalidateQueries({ queryKey: ["shift_changes", colony.id] });
    onClose();
  };
  const save = useMutation({
    mutationFn: async () => {
      const volunteer_id = vol === "none" ? null : vol;
      if (shift.id) {
        const patch: Partial<Shift> = { date, volunteer_id };
        if (volunteer_id !== shift.volunteer_id && shift.status === "needs_replacement" && volunteer_id) {
          patch.status = "covered" as const;
          patch.replacement_volunteer_id = volunteer_id;
        }
        const { error } = await supabase.from("shifts").update(patch).eq("id", shift.id);
        if (error) throw error;
      } else {
        if (day === "none") throw new Error("Elige un día de la semana");
        const weekday = Number(day);
        const start = new Date();
        const offset = (weekday - ((start.getDay() + 6) % 7) + 7) % 7;
        const first = addDays(start, offset);
        const rows = Array.from({ length: 26 }, (_, i) => ({
          colony_id: colony.id,
          date: isoDate(addDays(first, i * 7)),
          volunteer_id,
          original_volunteer_id: volunteer_id,
        }));
        const { error } = await supabase.from("shifts").insert(rows);
        if (error) throw error;
      }
    },
    onSuccess: () => { toast.success("Turno guardado"); done(); },
    onError,
  });
  const setStatus = useMutation({
    mutationFn: async (status: Shift["status"]) => {
      if (!shift.id) throw new Error("No se encontró el turno");
      const { error } = await supabase.from("shifts").update({ status }).eq("id", shift.id);
      if (error) throw error;
    },
    onSuccess: done,
    onError,
  });
  const del = useMutation({
    mutationFn: async () => {
      if (!shift.id) throw new Error("No se encontró el turno");
      const { error } = await supabase.from("shifts").delete().eq("id", shift.id);
      if (error) throw error;
    },
    onSuccess: done,
    onError,
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-background">
        <DialogHeader><DialogTitle className="font-display text-2xl">{shift.id ? "Editar turno" : "Nuevo turno"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          {shift.id ? (
            <div className="space-y-1.5"><Label>Fecha</Label><Input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} /></div>
          ) : (
            <div className="space-y-1.5">
              <Label>Día de la semana</Label>
              <WeekdaySelect value={day} onChange={setDay} />
              <p className="text-sm text-muted-foreground">Se creará el turno ese día cada semana durante los próximos 6 meses. Varios voluntarios pueden tener el mismo día.</p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Voluntario</Label>
            <Select value={vol} onValueChange={setVol}>
              <SelectTrigger className={field}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin asignar</SelectItem>
                {(members.data ?? []).filter((p) => p.active).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button size="xl" onClick={() => save.mutate()} disabled={save.isPending}>Guardar</Button>
          {shift.id && (
            <div className="grid grid-cols-2 gap-2">
              {shift.status === "cancelled" ? (
                <Button variant="outline" onClick={() => setStatus.mutate("scheduled")}>Reactivar</Button>
              ) : (
                <Button variant="outline" onClick={() => setStatus.mutate("cancelled")}>Cancelar turno</Button>
              )}
              <Button variant="destructive" onClick={() => confirm("¿Eliminar el turno y su historial?") && del.mutate()}>Eliminar</Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Tareas ---------------- */
function AdminTasks() {
  const { colony } = useShell();
  const tasks = useTasks(colony.id);
  const dailyTasks = (tasks.data ?? []).filter((task) => task.frequency !== "monthly");
  const monthlyTasks = (tasks.data ?? []).filter((task) => task.frequency === "monthly");
  const qc = useQueryClient();
  const onError = useErr();
  const [edit, setEdit] = useState<Partial<Task> | null>(null);
  const toggle = useMutation({
    mutationFn: async (t: Task) => {
      const { error } = await supabase.from("tasks").update({ active: !t.active }).eq("id", t.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks", colony.id] }),
    onError,
  });
  const remove = useMutation({
    mutationFn: async (t: Task) => {
      const { error } = await supabase.from("tasks").delete().eq("id", t.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Tarea eliminada"); qc.invalidateQueries({ queryKey: ["tasks", colony.id] }); },
    onError,
  });
  const askRemove = (t: Task) => {
    if (confirm(`¿Eliminar la tarea «${t.name}»? Se borrará también su historial de marcas.`)) remove.mutate(t);
  };
  return (
    <>
      <div className="mt-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Tareas de <b>{colony.name}</b></p>
        <Button onClick={() => setEdit({ sort_order: (tasks.data?.length ?? 0) + 1 })}><Plus /> Nueva tarea</Button>
      </div>
      <SectionTitle>Tareas diarias</SectionTitle>
      <div className="space-y-3">
        {dailyTasks.length === 0 && <Empty>No hay tareas diarias.</Empty>}
        {dailyTasks.map((t) => (
          <div key={t.id} className={cn("card-soft flex items-center gap-3 p-4", !t.active && "opacity-60")}>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t.name}</p>
              {t.description && <p className="text-sm text-muted-foreground">{t.description}</p>}
            </div>
            <Switch checked={t.active} onCheckedChange={() => toggle.mutate(t)} aria-label="Activa" />
            <Button variant="ghost" size="icon" onClick={() => setEdit(t)} aria-label="Editar"><Pencil /></Button>
            <Button variant="ghost" size="icon" className="text-destructive" onClick={() => askRemove(t)} aria-label="Eliminar"><Trash2 /></Button>
          </div>
        ))}
      </div>
      <SectionTitle>Tareas mensuales</SectionTitle>
      <div className="space-y-3">
        {monthlyTasks.length === 0 && <Empty>No hay tareas mensuales.</Empty>}
        {monthlyTasks.map((t) => (
          <div key={t.id} className={cn("card-soft flex items-center gap-3 p-4", !t.active && "opacity-60")}>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t.name}</p>
              {t.description && <p className="text-sm text-muted-foreground">{t.description}</p>}
            </div>
            <Switch checked={t.active} onCheckedChange={() => toggle.mutate(t)} aria-label="Activa" />
            <Button variant="ghost" size="icon" onClick={() => setEdit(t)} aria-label="Editar"><Pencil /></Button>
            <Button variant="ghost" size="icon" className="text-destructive" onClick={() => askRemove(t)} aria-label="Eliminar"><Trash2 /></Button>
          </div>
        ))}
      </div>
      {edit && <TaskDialog task={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function TaskDialog({ task, onClose }: { task: Partial<Task>; onClose: () => void }) {
  const { colony } = useShell();
  const qc = useQueryClient();
  const [name, setName] = useState(task.name ?? "");
  const [description, setDescription] = useState(task.description ?? "");
  const [order, setOrder] = useState(task.sort_order ?? 0);
  const [frequency, setFrequency] = useState(task.frequency ?? "daily");
  const save = useMutation({
    mutationFn: async () => {
      const row = { name: name.trim(), description: description.trim() || null, sort_order: order, frequency };
      const { error } = task.id
        ? await supabase.from("tasks").update(row).eq("id", task.id)
        : await supabase.from("tasks").insert({ ...row, colony_id: colony.id });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["tasks", colony.id] }); onClose(); },
    onError: useErr(),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-background">
        <DialogHeader><DialogTitle className="font-display text-2xl">{task.id ? "Editar tarea" : "Nueva tarea"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5"><Label>Nombre</Label><Input className={field} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Descripción</Label><Textarea className="bg-card" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <div className="space-y-1.5">
            <Label>Frecuencia</Label>
            <Select value={frequency} onValueChange={setFrequency}>
              <SelectTrigger className={field}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Diaria (cada día)</SelectItem>
                <SelectItem value="monthly">Mensual (una vez al mes)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>Orden</Label><Input type="number" className={field} value={order} onChange={(e) => setOrder(Number(e.target.value) || 0)} /></div>
          <Button size="xl" disabled={!name.trim() || save.isPending} onClick={() => save.mutate()}>Guardar</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Voluntarios ---------------- */
function useMemberships() {
  return useQuery({
    queryKey: ["all_memberships"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_colonies").select("*");
      if (error) throw error;
      return data;
    },
  });
}

function AdminVolunteers() {
  const { colony, isAdmin } = useShell();
  const profiles = useProfiles();
  const colonies = useColonies();
  const memberships = useMemberships();
  const fetchRoles = useServerFn(listRoles);
  const roles = useQuery({ queryKey: ["roles"], queryFn: () => fetchRoles() });
  const [edit, setEdit] = useState<Profile | null>(null);
  const [creating, setCreating] = useState(false);
  const qc = useQueryClient();
  const reactivate = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("profiles").update({ active: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Voluntario reactivado");
      qc.invalidateQueries({ queryKey: ["profiles"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const roleOf = (id: string): "admin" | "coordinator" | "volunteer" => {
    const rs = (roles.data ?? []).filter((r) => r.user_id === id).map((r) => r.role);
    return rs.includes("admin") ? "admin" : rs.includes("coordinator") ? "coordinator" : "volunteer";
  };
  const cols = (id: string) =>
    (memberships.data ?? []).filter((m) => m.user_id === id).map((m) => colonies.data?.find((c) => c.id === m.colony_id)?.name).filter(Boolean);

  return (
    <>
      <div className="mt-4 flex justify-end">
        <Button onClick={() => setCreating(true)}><Plus /> Nuevo voluntario</Button>
      </div>
      {(() => {
        const all = (profiles.data ?? []).filter((p) => !p.deleted_at && !p.removed);
        const act = all.filter((p) => p.active);
        const hasCol = (id: string) => (memberships.data ?? []).some((m) => m.user_id === id);
        const inCol = (id: string) => (memberships.data ?? []).some((m) => m.user_id === id && m.colony_id === colony.id);
        return [
          { title: "Administración", rows: act.filter((p) => roleOf(p.id) === "admin"), hideEmpty: false },
          { title: "Coordinación y Gestión", rows: act.filter((p) => roleOf(p.id) === "coordinator"), hideEmpty: false },
          { title: `Voluntarios de ${colony.name}`, rows: act.filter((p) => roleOf(p.id) === "volunteer" && inCol(p.id)), hideEmpty: false },
          { title: "Voluntarios sin colonia", rows: act.filter((p) => roleOf(p.id) === "volunteer" && !hasCol(p.id)), hideEmpty: true },
          { title: `Inactivos (${all.filter((p) => !p.active).length})`, rows: all.filter((p) => !p.active), hideEmpty: true },
        ].filter((s) => !(s.hideEmpty && s.rows.length === 0));
      })().map((sec) => (
      <div key={sec.title} className="mt-6 space-y-3">
        <p className="font-display text-base font-semibold">{sec.title} <span className="text-sm text-muted-foreground">· {sec.rows.length}</span></p>
        {sec.rows.length === 0 && <p className="text-sm text-muted-foreground">Nadie todavía.</p>}
        {sec.rows.map((p) => { const can = isAdmin || roleOf(p.id) !== "admin"; return (
          <div key={p.id} role="button" tabIndex={0} onClick={() => can && setEdit(p)} onKeyDown={(e) => can && e.key === "Enter" && setEdit(p)} className={cn("card-soft block w-full p-4", can && "cursor-pointer", " text-left", !p.active && "opacity-60")}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-lg font-semibold">{p.name}</p>
              <span className={cn("rounded-md px-2 py-0.5 text-xs font-bold", roleOf(p.id) === "admin" ? "bg-primary/15 text-primary" : "bg-secondary")}>
                {roleOf(p.id) === "admin" ? "Admin" : roleOf(p.id) === "coordinator" ? "Coordinación" : "Voluntario"}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">{p.pending_access ? "Sin acceso a la aplicación" : p.email}{!p.active && " · Inactivo"}</p>
            <p className="text-sm font-semibold">{cols(p.id).join(", ") || "Sin colonia"}</p>
            {p.phone && <p className="text-sm text-muted-foreground">📞 {p.phone}</p>}
            {!p.active && can && (
              <Button
                size="sm"
                variant="outline"
                className="mt-2"
                disabled={reactivate.isPending}
                onClick={(e) => { e.stopPropagation(); reactivate.mutate(p.id); }}
              >
                Reactivar voluntario
              </Button>
            )}
          </div>
        ); })}
      </div>
      ))}
      {edit && (
        <VolunteerDialog
          profile={edit}
          role={roleOf(edit.id)}
          colonyDays={(memberships.data ?? [])
            .filter((m) => m.user_id === edit.id)
            .map((m) => ({ colony_id: m.colony_id, weekdays: m.shift_weekdays ?? [] }))}
          onClose={() => setEdit(null)}
        />
      )}
      {creating && <CreateVolunteerDialog onClose={() => setCreating(false)} />}
    </>
  );
}

type ColonyDay = { colony_id: string; weekdays: number[] };

/** Replace future scheduled shifts of a volunteer with recurring weekly shifts; the backend keeps them topped up a year ahead indefinitely. */
async function scheduleWeekly(userId: string, assignments: ColonyDay[]) {
  const today = isoDate();
  for (const a of assignments) {
    const { data: future, error: fe } = await supabase.from("shifts").select("id, date")
      .eq("volunteer_id", userId).eq("colony_id", a.colony_id).eq("status", "scheduled").gte("date", today);
    if (fe) throw fe;
    const stale = (future ?? []).filter((f) => !a.weekdays.includes((new Date(f.date + "T12:00:00").getDay() + 6) % 7)).map((f) => f.id);
    if (stale.length) {
      const { error: de } = await supabase.from("shifts").delete().in("id", stale);
      if (de) throw de;
    }
    const { error } = await supabase.rpc("ensure_recurring_shifts", { _colony_id: a.colony_id });
    if (error) throw error;
  }
}

function WeekdaySelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={field}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="none">Sin día fijo</SelectItem>
        {WEEKDAYS.map((d, i) => <SelectItem key={d} value={String(i)}>{d}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

const SHORT_DAYS = ["L", "M", "X", "J", "V", "S", "D"];
function WeekdayChips({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {SHORT_DAYS.map((d, i) => {
        const on = value.includes(i);
        return (
          <button key={i} type="button" title={WEEKDAYS[i]} aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== i) : [...value, i].sort())}
            className={`grid size-9 place-items-center rounded-full text-sm font-bold transition-colors ${on ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
            {d}
          </button>
        );
      })}
    </div>
  );
}

function ColonyDayPicker({ value, onChange }: { value: ColonyDay[]; onChange: (v: ColonyDay[]) => void }) {
  const colonies = useColonies();
  return (
    <div className="space-y-2">
      {(colonies.data ?? []).map((c) => {
        const cur = value.find((v) => v.colony_id === c.id);
        return (
          <div key={c.id} className="rounded-xl bg-card p-3">
            <label className="flex items-center gap-3 font-semibold">
              <Checkbox
                checked={!!cur}
                onCheckedChange={(v) =>
                  onChange(v ? [...value, { colony_id: c.id, weekdays: [] }] : value.filter((x) => x.colony_id !== c.id))
                }
              />
              {c.name}
            </label>
            {cur && (
              <div className="mt-2 space-y-1 pl-7">
                <Label className="text-xs text-muted-foreground">Días de turno en esta colonia (puedes marcar varios)</Label>
                <WeekdayChips value={cur.weekdays} onChange={(w) => onChange(value.map((x) => (x.colony_id === c.id ? { ...x, weekdays: w } : x)))} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ColonyPicker({ value, onChange }: { value: ColonyDay[]; onChange: (v: ColonyDay[]) => void }) {
  const colonies = useColonies();
  return (
    <div className="space-y-2">
      {(colonies.data ?? []).map((c) => (
        <label key={c.id} className="flex items-center gap-3 rounded-xl bg-card p-3 font-semibold">
          <Checkbox
            checked={value.some((v) => v.colony_id === c.id)}
            onCheckedChange={(v) =>
              onChange(v ? [...value, { colony_id: c.id, weekdays: [] }] : value.filter((x) => x.colony_id !== c.id))
            }
          />
          {c.name}
        </label>
      ))}
    </div>
  );
}

function VolunteerDialog({ profile, role, colonyDays, onClose }: { profile: Profile; role: "admin" | "coordinator" | "volunteer"; colonyDays: ColonyDay[]; onClose: () => void }) {
  const qc = useQueryClient();
  const saveRole = useServerFn(setUserRole);
  const activate = useServerFn(activateVolunteer);
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [active, setActive] = useState(profile.active);
  const [r, setR] = useState(role);
  const [cols, setCols] = useState<ColonyDay[]>(colonyDays);
  const { userId: meId, isAdmin } = useShell();
  const removeFn = useServerFn(deleteUser);
  const [confirmDel, setConfirmDel] = useState(false);
  const [accessEmail, setAccessEmail] = useState("");
  const [accessPassword, setAccessPassword] = useState("");
  const del = useMutation({
    mutationFn: () => removeFn({ data: { userId: profile.id } }),
    onSuccess: () => { toast.success("Usuario eliminado"); qc.invalidateQueries(); onClose(); },
    onError: useErr(),
  });
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").update({
        name: name.trim(), phone: phone.trim() || null, bio: bio.trim() || null, active,
      }).eq("id", profile.id);
      if (error) throw error;
      const before = new Map(colonyDays.map((c) => [c.colony_id, c.weekdays.join(",")]));
      const after = new Set(cols.map((c) => c.colony_id));
      const add = cols.filter((c) => !before.has(c.colony_id));
      const remove = colonyDays.filter((c) => !after.has(c.colony_id));
      const changed = cols.filter((c) => before.has(c.colony_id) && before.get(c.colony_id) !== c.weekdays.join(","));
      if (add.length) {
        const { error: e } = await supabase.from("user_colonies").insert(
          add.map((c) => ({ user_id: profile.id, colony_id: c.colony_id, shift_weekdays: isAdmin ? c.weekdays : [] })),
        );
        if (e) throw e;
      }
      for (const c of remove) {
        const { error: e } = await supabase.from("user_colonies").delete().eq("user_id", profile.id).eq("colony_id", c.colony_id);
        if (e) throw e;
      }
      for (const c of isAdmin ? changed : []) {
        const { error: e } = await supabase.from("user_colonies").update({ shift_weekdays: c.weekdays })
          .eq("user_id", profile.id).eq("colony_id", c.colony_id);
        if (e) throw e;
      }
      if (isAdmin && (add.length || remove.length || changed.length)) await scheduleWeekly(profile.id, cols);
      if (r !== role) await saveRole({ data: { userId: profile.id, role: r } });
    },
    onSuccess: () => { toast.success("Guardado"); qc.invalidateQueries(); onClose(); },
    onError: useErr(),
  });
  const activation = useMutation({
    mutationFn: () => activate({ data: { userId: profile.id, email: accessEmail, password: accessPassword } }),
    onSuccess: () => { toast.success("Acceso activado"); qc.invalidateQueries(); onClose(); },
    onError: useErr(),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto bg-background">
        <DialogHeader><DialogTitle className="font-display text-2xl">{profile.name}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">{profile.pending_access ? "Todavía no puede entrar en la aplicación" : profile.email}</p>
          <div className="space-y-1.5"><Label>Nombre</Label><Input className={field} value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Teléfono</Label><Input className={field} value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Información</Label><Textarea className="bg-card" value={bio} onChange={(e) => setBio(e.target.value)} /></div>
          <div className="space-y-1.5">
            <Label>Rol</Label>
            <Select value={r} onValueChange={(v) => setR(v as any)} disabled={!isAdmin}>
              <SelectTrigger className={field}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="volunteer">Voluntario</SelectItem>
                <SelectItem value="coordinator">Coordinador / Gestor</SelectItem>
                {isAdmin && <SelectItem value="admin">Administrador</SelectItem>}
              </SelectContent>
            </Select>
          </div>
          {isAdmin ? (
            <div className="space-y-1.5"><Label>Colonias y día de turno</Label><ColonyDayPicker value={cols} onChange={setCols} /></div>
          ) : (
            <div className="space-y-1.5"><Label>Colonias</Label><ColonyPicker value={cols} onChange={setCols} /><p className="text-xs text-muted-foreground">Los días de turno los asigna un administrador.</p></div>
          )}
          <label className="flex items-center justify-between rounded-xl bg-card p-3 font-semibold">
            Cuenta activa <Switch checked={active} onCheckedChange={setActive} />
          </label>
          <Button size="xl" disabled={save.isPending} onClick={() => save.mutate()}>Guardar</Button>
          {profile.pending_access && (
            <div className="space-y-3 rounded-xl bg-sky/10 p-3">
              <p className="font-display font-semibold">Activar acceso</p>
              <div className="space-y-1.5"><Label>Correo</Label><Input type="email" className={field} value={accessEmail} onChange={(e) => setAccessEmail(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Contraseña inicial (mín. 8)</Label><Input type="password" className={field} value={accessPassword} onChange={(e) => setAccessPassword(e.target.value)} /></div>
              <Button variant="mint" className="w-full" disabled={activation.isPending || !accessEmail || accessPassword.length < 8} onClick={() => activation.mutate()}>Crear acceso</Button>
            </div>
          )}
          {isAdmin && profile.id !== meId && (
            confirmDel ? (
              <div className="space-y-2 rounded-xl bg-tomato/10 p-3">
                <p className="text-sm font-semibold">¿Eliminar a {profile.name}? Ya no podrá entrar y se quitarán sus turnos futuros. Su nombre seguirá en el historial.</p>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => setConfirmDel(false)}>Cancelar</Button>
                  <Button variant="destructive" className="flex-1" disabled={del.isPending} onClick={() => del.mutate()}>Eliminar</Button>
                </div>
              </div>
            ) : (
              <Button variant="ghost" className="w-full text-tomato" onClick={() => setConfirmDel(true)}>Eliminar usuario</Button>
            )
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CreateVolunteerDialog({ onClose }: { onClose: () => void }) {
  const { isAdmin } = useShell();
  const qc = useQueryClient();
  const create = useServerFn(createVolunteer);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"admin" | "coordinator" | "volunteer">("volunteer");
  const [cols, setCols] = useState<ColonyDay[]>([]);
  const [phone, setPhone] = useState("");
  const m = useMutation({
    mutationFn: async () => {
      const finalCols = isAdmin ? cols : cols.map((c) => ({ ...c, weekdays: [] }));
      const result = await create({
        data: {
          name, email: email.trim(), password, phone: phone.trim(), role,
          colonies: finalCols.map((c) => ({ colony_id: c.colony_id, shift_weekdays: c.weekdays })),
        },
      });
      if (isAdmin) await scheduleWeekly(result.id, cols);
      return result;
    },
    onSuccess: (result) => { toast.success(result.pending ? "Voluntario guardado sin acceso" : "Voluntario creado con acceso"); qc.invalidateQueries(); onClose(); },
    onError: useErr(),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto bg-background">
        <DialogHeader><DialogTitle className="font-display text-2xl">Nuevo voluntario</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5"><Label>Nombre</Label><Input className={field} value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Correo (opcional)</Label><Input type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          {email.trim() && <div className="space-y-1.5"><Label>Contraseña inicial (mín. 8)</Label><Input type="password" className={field} value={password} onChange={(e) => setPassword(e.target.value)} /></div>}
          <div className="space-y-1.5"><Label>Teléfono</Label><Input type="tel" className={field} value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <div className="space-y-1.5">
            <Label>Rol</Label>
            <Select value={role} onValueChange={(v) => setRole(v as any)}>
              <SelectTrigger className={field}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="volunteer">Voluntario</SelectItem>
                {isAdmin && <SelectItem value="coordinator">Coordinador / Gestor</SelectItem>}
                {isAdmin && <SelectItem value="admin">Administrador</SelectItem>}
              </SelectContent>
            </Select>
          </div>
          {isAdmin ? (
            <div className="space-y-1.5"><Label>Colonias y día de turno</Label><ColonyDayPicker value={cols} onChange={setCols} /></div>
          ) : (
            <div className="space-y-1.5">
              <Label>Colonias</Label>
              <ColonyPicker value={cols} onChange={setCols} />
              <p className="text-xs text-muted-foreground">El día de turno lo asigna un administrador.</p>
            </div>
          )}
          {!email.trim() && <p className="text-sm text-muted-foreground">Se guardará en el equipo y en los turnos. Podrás crear su acceso más adelante.</p>}
          <Button size="xl" disabled={m.isPending || !name.trim() || (!!email.trim() && password.length < 8)} onClick={() => m.mutate()}>Crear</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Colonias ---------------- */
function AdminColonies() {
  const { isAdmin } = useShell();
  const colonies = useColonies();
  const [edit, setEdit] = useState<Partial<Colony> | null>(null);
  return (
    <>
      <div className="mt-4 flex justify-end">
        <Button onClick={() => setEdit({})}><Plus /> Nueva colonia</Button>
      </div>
      <div className="mt-4 space-y-3">
        {(colonies.data ?? []).map((c) => (
          <button key={c.id} onClick={() => setEdit(c)} className={cn("card-soft block w-full p-4 text-left", !c.active && "opacity-60")}>
            <div className="flex items-center justify-between">
              <p className="font-display text-lg font-semibold">{c.name}</p>
              <span className={cn("rounded-md px-2 py-0.5 text-xs font-bold", c.active ? "bg-mint/15 text-mint" : "bg-secondary")}>
                {c.active ? "Activa" : "Inactiva"}
              </span>
            </div>
            {c.description && <p className="text-sm text-muted-foreground">{c.description}</p>}
            <p className="text-xs text-muted-foreground">Creada {format(new Date(c.created_at), "d MMM yyyy", { locale: es })}</p>
          </button>
        ))}
      </div>
      {edit && <ColonyDialog colony={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function ColonyDialog({ colony, onClose }: { colony: Partial<Colony>; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(colony.name ?? "");
  const [description, setDescription] = useState(colony.description ?? "");
  const [active, setActive] = useState(colony.active ?? true);
  const [address, setAddress] = useState(colony.address ?? "");
  const [cats, setCats] = useState(colony.cat_count == null ? "" : String(colony.cat_count));
  const [wa, setWa] = useState(colony.whatsapp_group ?? "");
  const [welcome, setWelcome] = useState(colony.welcome_message ?? "");
  const [tabs, setTabs] = useState<string[]>((colony as any).enabled_tabs ?? ["turnos"]);
  const save = useMutation({
    mutationFn: async () => {
      const row = { name: name.trim(), description: description.trim() || null, active, address: address.trim() || null, cat_count: cats === "" ? null : Math.max(0, Math.floor(Number(cats)) || 0), whatsapp_group: wa.trim() || null, welcome_message: welcome.trim() || null, enabled_tabs: tabs };
      if (colony.id) {
        const { error } = await supabase.from("colonies").update(row).eq("id", colony.id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("colonies").insert(row).select().single();
        if (error) throw error;
        const defaults = ["Poner comida", "Cambiar agua", "Limpiar comederos", "Revisar refugios", "Comprobar estado de los gatos"];
        await supabase.from("tasks").insert(defaults.map((n, i) => ({ colony_id: data.id, name: n, sort_order: i + 1 })));
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["colonies"] }); onClose(); },
    onError: useErr(),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-background">
        <DialogHeader><DialogTitle className="font-display text-2xl">{colony.id ? "Editar colonia" : "Nueva colonia"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5"><Label>Nombre</Label><Input className={field} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Dirección</Label><Input className={field} maxLength={200} value={address} onChange={(e) => setAddress(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Mensaje de bienvenida</Label><Textarea className="bg-card" maxLength={240} placeholder="¡Gracias por cuidar de nuestros gatos!" value={welcome} onChange={(e) => setWelcome(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Enlace del grupo de WhatsApp</Label><Input className={field} maxLength={300} placeholder="https://chat.whatsapp.com/..." value={wa} onChange={(e) => setWa(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Número de gatos</Label><Input type="number" min={0} className={field} value={cats} onChange={(e) => setCats(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Descripción</Label><Textarea className="bg-card" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <div className="space-y-2 rounded-xl bg-card p-3">
            <p className="font-semibold">Secciones visibles para voluntarios</p>
            <p className="text-xs text-muted-foreground">Administración y coordinación siempre ven todas.</p>
            {[["hoy", "Hoy"], ["turnos", "Turnos"], ["equipo", "Equipo"], ["incidencias", "Incidencias"]].map(([k, l]) => (
              <label key={k} className="flex items-center justify-between py-1">
                {l}
                <Switch
                  checked={tabs.includes(k!)}
                  onCheckedChange={(on) => setTabs((p) => (on ? [...p, k!] : p.length > 1 ? p.filter((x) => x !== k) : p))}
                />
              </label>
            ))}
          </div>
          <label className="flex items-center justify-between rounded-xl bg-card p-3 font-semibold">
            Colonia activa <Switch checked={active} onCheckedChange={setActive} />
          </label>
          {!colony.id && <p className="text-sm text-muted-foreground">Se crearán las 5 tareas diarias habituales, que podrás editar.</p>}
          <Button size="xl" disabled={!name.trim() || save.isPending} onClick={() => save.mutate()}>Guardar</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
