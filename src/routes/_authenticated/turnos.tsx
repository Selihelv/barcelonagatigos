import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Empty, SectionTitle, useShell } from "@/components/AppShell";
import { ShiftCard } from "@/components/shifts";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useProfileMap, useShiftChanges, useShiftsRange, type Shift } from "@/lib/queries";
import { CHANGE_LABEL, hhmm, isoDate, parseIso } from "@/lib/labels";

export const Route = createFileRoute("/_authenticated/turnos")({
  head: () => ({
    meta: [
      { title: "Turnos — Colonias" },
      { name: "description", content: "Tus próximos turnos y los turnos que necesitan sustituto." },
      { property: "og:title", content: "Turnos — Colonias" },
      { property: "og:description", content: "Tus próximos turnos y los turnos que necesitan sustituto." },
    ],
  }),
  component: () => (
    <AppShell eyebrow="Turnos">
      <Shifts />
    </AppShell>
  ),
});

function Shifts() {
  const { colony, userId } = useShell();
  const qc = useQueryClient();
  const name = useProfileMap();
  const today = isoDate();
  const shifts = useShiftsRange(colony.id, today, isoDate(addDays(new Date(), 120)));
  const changes = useShiftChanges(colony.id, 20);
  const [confirm, setConfirm] = useState<Shift | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["shifts", colony.id] });
    qc.invalidateQueries({ queryKey: ["shift_changes", colony.id] });
  };
  const release = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("request_replacement", { _shift_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Avisado. Tus compañeros verán que buscas sustituto.");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const cover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cover_shift", { _shift_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("¡Gracias! El turno es tuyo.");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const all = shifts.data ?? [];
  const mine = all.filter((s) => s.volunteer_id === userId && (s.status === "scheduled" || s.status === "covered"));
  const needed = all.filter((s) => s.status === "needs_replacement");

  return (
    <>
      <div className="card-soft shadow-chunky p-4">
        <p className="text-sm font-semibold text-muted-foreground">Próximos turnos tuyos</p>
        <p className="font-display text-3xl font-semibold">{mine.length}</p>
      </div>

      <SectionTitle
        right={needed.length > 0 ? <span className="rounded-full bg-tomato px-3 py-1 font-display text-sm font-semibold text-primary-foreground">{needed.length}</span> : undefined}
      >
        Necesitan sustituto
      </SectionTitle>
      <div className="space-y-3">
        {needed.length === 0 && <Empty>Ningún turno pendiente de cubrir.</Empty>}
        {needed.map((s) => {
          const isMine = (s.original_volunteer_id ?? s.volunteer_id) === userId;
          return (
            <ShiftCard
              key={s.id}
              shift={s}
              showDate
              action={
                isMine ? (
                  <p className="text-sm font-semibold text-muted-foreground">Esperando a que alguien se ofrezca…</p>
                ) : (
                  <Button variant="mint" size="lg" className="w-full" disabled={cover.isPending} onClick={() => cover.mutate(s.id)}>
                    Me ofrezco
                  </Button>
                )
              }
            />
          );
        })}
      </div>

      <SectionTitle>Mis próximos turnos</SectionTitle>
      <div className="space-y-3">
        {mine.length === 0 && <Empty>No tienes turnos próximos.</Empty>}
        {mine.map((s) => (
          <ShiftCard
            key={s.id}
            shift={s}
            showDate
            action={
              <Button variant="outline" size="lg" className="w-full" onClick={() => setConfirm(s)}>
                No puedo asistir
              </Button>
            }
          />
        ))}
      </div>

      <SectionTitle>Cambios recientes</SectionTitle>
      <div className="card-soft divide-y divide-border">
        {(changes.data ?? []).length === 0 && <p className="p-4 text-sm text-muted-foreground">Sin cambios todavía.</p>}
        {(changes.data ?? []).map((c: any) => (
          <div key={c.id} className="p-4 text-sm">
            <p className="font-semibold">
              {CHANGE_LABEL[c.action] ?? c.action}
              {c.shifts && (
                <span className="font-normal text-muted-foreground">
                  {" "}· {format(parseIso(c.shifts.date), "d MMM", { locale: es })} {hhmm(c.shifts.start_time)}
                </span>
              )}
            </p>
            <p className="text-muted-foreground">
              {c.action === "covered"
                ? `${name(c.original_volunteer_id)} → ${name(c.replacement_volunteer_id)}`
                : c.action === "edited"
                  ? `${name(c.original_volunteer_id)} → ${name(c.replacement_volunteer_id)}`
                  : name(c.original_volunteer_id)}
              {" · "}
              {format(new Date(c.changed_at), "dd/MM HH:mm")}
            </p>
          </div>
        ))}
      </div>

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display">¿No puedes asistir?</AlertDialogTitle>
            <AlertDialogDescription>
              Avisaremos al equipo de {colony.name} para que alguien se ofrezca a cubrir tu turno
              {confirm && ` del ${format(parseIso(confirm.date), "d 'de' MMMM", { locale: es })}`}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirm) release.mutate(confirm.id);
                setConfirm(null);
              }}
            >
              Pedir sustituto
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
