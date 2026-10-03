import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Empty, SectionTitle, useShell } from "@/components/AppShell";
import { ShiftCard } from "@/components/shifts";
import { ShiftCalendar } from "@/components/ShiftCalendar";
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
import { useShiftsRange, type Shift } from "@/lib/queries";
import { isoDate, parseIso } from "@/lib/labels";

export const Route = createFileRoute("/_authenticated/turnos")({
  head: () => ({
    meta: [
      { title: "Turnos — Colonias" },
      { name: "description", content: "Calendario de turnos, solicitudes de cambio y tus próximos turnos." },
      { property: "og:title", content: "Turnos — Colonias" },
      { property: "og:description", content: "Calendario de turnos, solicitudes de cambio y tus próximos turnos." },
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
  const today = isoDate();
  const shifts = useShiftsRange(colony.id, today, isoDate(addDays(new Date(), 120)));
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
  const changeRequests = all.filter((s) => s.status === "needs_replacement");

  return (
    <>
      <ShiftCalendar />

      <SectionTitle
        right={changeRequests.length > 0 ? <span className="rounded-full bg-tomato px-3 py-1 font-display text-sm font-semibold text-primary-foreground">{changeRequests.length}</span> : undefined}
      >
        Solicitudes de cambio
      </SectionTitle>
      <div className="space-y-3">
        {changeRequests.length === 0 && <Empty>No hay solicitudes de cambio.</Empty>}
        {changeRequests.map((s) => {
          const isMine = (s.original_volunteer_id ?? s.volunteer_id) === userId;
          return (
            <ShiftCard
              key={s.id}
              shift={s}
              showDate
              action={
                s.status === "covered" ? undefined : isMine ? (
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
