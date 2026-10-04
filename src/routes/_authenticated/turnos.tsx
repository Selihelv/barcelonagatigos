import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addDays } from "date-fns";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Empty, SectionTitle, useShell } from "@/components/AppShell";
import { ShiftCard } from "@/components/shifts";
import { ShiftCalendar } from "@/components/ShiftCalendar";
import { Button } from "@/components/ui/button";
import { useIsHidden, useProfileMap, useShiftsRange } from "@/lib/queries";
import { findShift, longDate, waMessages } from "@/lib/whatsapp";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { useState } from "react";
import { isoDate } from "@/lib/labels";

export const Route = createFileRoute("/_authenticated/turnos")({
  head: () => ({
    meta: [
      { title: "Turnos — Colonias" },
      { name: "description", content: "Calendario de turnos y solicitudes de cambio pendientes." },
      { property: "og:title", content: "Turnos — Colonias" },
      { property: "og:description", content: "Calendario de turnos y solicitudes de cambio pendientes." },
    ],
  }),
  component: () => (
    <AppShell eyebrow="Turnos">
      <Shifts />
    </AppShell>
  ),
});

function Shifts() {
  const { colony, userId, isAdmin } = useShell();
  const isHidden = useIsHidden();
  const nameOf = useProfileMap();
  const qc = useQueryClient();
  const today = isoDate();
  const shifts = useShiftsRange(colony.id, today, isoDate(addDays(new Date(), 120)));
  const [justCovered, setJustCovered] = useState<{ date: string; text: string } | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["shifts", colony.id] });
    qc.invalidateQueries({ queryKey: ["shift_changes", colony.id] });
  };
  const cover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cover_shift", { _shift_id: id });
      if (error) throw error;
    },
    onSuccess: (_, id) => {
      const s = findShift(qc, colony.id, id);
      if (s) setJustCovered({ date: s.date, text: waMessages.covered(colony.name, s.date, nameOf(userId), nameOf(s.original_volunteer_id ?? s.volunteer_id)) });
      toast.success("¡Gracias! El turno es tuyo.");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const all = shifts.data ?? [];
  const changeRequests = all.filter(
    (s) => s.status === "needs_replacement" && !isHidden(s.volunteer_id) && !isHidden(s.original_volunteer_id),
  );

  return (
    <>
      {justCovered && (
        <div className="card-soft mb-4 space-y-3 border-2 border-mint p-4">
          <p className="font-display text-lg font-semibold">¡Turno cubierto!</p>
          <p className="text-sm text-muted-foreground">Ya eres el voluntario del {longDate(justCovered.date)}. Avisa al grupo:</p>
          <WhatsAppButton text={justCovered.text}>📲 Avisar al grupo de WhatsApp</WhatsAppButton>
          <Button variant="ghost" size="sm" className="w-full" onClick={() => setJustCovered(null)}>Cerrar</Button>
        </div>
      )}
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
          const alreadyGoing = all.some(
            (o) => o.id !== s.id && o.date === s.date && o.volunteer_id === userId && (o.status === "scheduled" || o.status === "covered"),
          );
          return (
            <ShiftCard
              key={s.id}
              shift={s}
              showDate
              action={
                isMine || isAdmin ? (
                  <div className="space-y-2">
                    {isMine && <p className="text-sm font-semibold text-muted-foreground">Esperando a que alguien se ofrezca…</p>}
                    <WhatsAppButton text={waMessages.replacement(colony.name, s.date, nameOf(s.original_volunteer_id ?? s.volunteer_id))}>
                      📲 Avisar al grupo de WhatsApp
                    </WhatsAppButton>
                    {!isMine && !alreadyGoing && (
                      <Button variant="mint" size="lg" className="w-full" disabled={cover.isPending} onClick={() => cover.mutate(s.id)}>Me ofrezco</Button>
                    )}
                  </div>
                ) : alreadyGoing ? (
                  <p className="text-sm font-semibold text-muted-foreground">Ya tienes turno ese día.</p>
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

    </>
  );
}
