import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell, Empty, SectionTitle, useShell } from "@/components/AppShell";
import { IncidentCard, IncidentDetailDialog, ReportIncidentDialog } from "@/components/incidents";
import { Button } from "@/components/ui/button";
import { useIncidents, type Incident } from "@/lib/queries";
import { PRIORITY_ORDER } from "@/lib/labels";

export const Route = createFileRoute("/_authenticated/incidencias")({
  head: () => ({
    meta: [
      { title: "Incidencias — Colonias" },
      { name: "description", content: "Reporta y sigue los problemas de tu colonia." },
      { property: "og:title", content: "Incidencias — Colonias" },
      { property: "og:description", content: "Reporta y sigue los problemas de tu colonia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <AppShell>
      <IncidentsPage />
    </AppShell>
  ),
});

function IncidentsPage() {
  const { colony, userId, isManager } = useShell();
  const incidents = useIncidents(colony.id);
  const [reportOpen, setReportOpen] = useState(false);
  const [detail, setDetail] = useState<Incident | null>(null);
  const all = incidents.data ?? [];
  const open = all
    .filter((i) => i.status !== "resolved")
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  const resolved = all.filter((i) => i.status === "resolved");

  return (
    <>
      <div className="mt-6">
        <Button variant="report" size="xl" onClick={() => setReportOpen(true)}>
          + Reportar incidencia
        </Button>
      </div>

      <SectionTitle>Abiertas</SectionTitle>
      <div className="space-y-3">
        {open.length === 0 && <Empty>No hay incidencias abiertas. 🎉</Empty>}
        {open.map((i) => (
          <IncidentCard key={i.id} incident={i} onClick={() => setDetail(i)} />
        ))}
      </div>

      <SectionTitle>Historial</SectionTitle>
      <div className="space-y-3">
        {resolved.length === 0 && <Empty>Aún no hay incidencias resueltas.</Empty>}
        {resolved.map((i) => (
          <IncidentCard key={i.id} incident={i} onClick={() => setDetail(i)} />
        ))}
      </div>

      <ReportIncidentDialog open={reportOpen} onOpenChange={setReportOpen} colonyId={colony.id} userId={userId} />
      <IncidentDetailDialog incident={detail} onClose={() => setDetail(null)} isAdmin={isManager} />
    </>
  );
}
