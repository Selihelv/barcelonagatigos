import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Empty, SectionTitle, useShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useProfileMap } from "@/lib/queries";


const STATUS: Record<string, string> = {
  resident: "En la colonia", treatment: "En tratamiento", adopted: "Adoptado / acogida", missing: "Desaparecido", deceased: "Fallecido",
};

function csv(rows: (string | number | null | undefined)[][]) {
  return rows
    .map((r) =>
      r
        .map((v) => {
          let s = String(v ?? "");
          // Neutralize spreadsheet formula injection: prefix cells starting with =, +, -, @ (or tab/CR) with a single quote
          if (/^[\t\r ]*[=+\-@]/.test(s)) s = `'${s}`;
          return `"${s.replace(/"/g, '""')}"`;
        })
        .join(";"),
    )
    .join("\n");
}

export function Reports() {
  const { colony, isManager } = useShell();
  const name = useProfileMap();
  const now = new Date();
  const [period, setPeriod] = useState<"month" | "year">("month");
  const [month, setMonth] = useState(now.toISOString().slice(0, 7));
  const [busy, setBusy] = useState(false);

  if (!isManager) return <Empty>Solo coordinación y administración pueden ver los informes.</Empty>;

  const range = () => {
    if (period === "year") { const y = month.slice(0, 4); return [`${y}-01-01`, `${y}-12-31`]; }
    const y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7));
    const last = new Date(y, m, 0).getDate();
    return [`${month}-01`, `${month}-${String(last).padStart(2, "0")}`];
  };

  const exportCsv = async () => {
    setBusy(true);
    try {
      const [from, to] = range();
      const [cats, shifts, incidents] = await Promise.all([
        supabase.from("colony_cats").select("*").eq("colony_id", colony.id).order("name"),
        supabase.from("shifts").select("*").eq("colony_id", colony.id).gte("date", from).lte("date", to).neq("status", "cancelled"),
        supabase.from("incidents").select("*").eq("colony_id", colony.id).gte("created_at", from).lte("created_at", `${to}T23:59:59`),
      ]);
      const err = cats.error || shifts.error || incidents.error;
      if (err) throw err;
      const c = cats.data ?? [];
      const living = c.filter((x) => ["resident", "treatment", "missing"].includes(x.status));
      const cer = living.filter((x) => x.cer_enabled);
      const ster = cer.filter((x) => x.sterilized).length;
      const s = shifts.data ?? [];
      const byVol = new Map<string, { total: number; visited: number }>();
      s.forEach((x) => {
        if (!x.volunteer_id) return;
        const v = byVol.get(x.volunteer_id) ?? { total: 0, visited: 0 };
        v.total++; if (x.arrived_at) v.visited++;
        byVol.set(x.volunteer_id, v);
      });
      const inc = incidents.data ?? [];
      const rows: (string | number | null)[][] = [
        [`Informe de ${colony.name}`, `${from} a ${to}`], [],
        ["RESUMEN"],
        ["Gatos en la colonia", living.length],
        ["Gatos en campaña CER", cer.length],
        ["Esterilizados (CER)", ster],
        ["% esterilización (CER)", cer.length ? `${Math.round((ster / cer.length) * 100)}%` : "0%"],
        ["Turnos del periodo", s.length],
        ["Visitas realizadas", s.filter((x) => x.arrived_at).length],
        ["Incidencias abiertas en el periodo", inc.length],
        ["Incidencias resueltas", inc.filter((x) => x.status === "resolved").length],
        [], ["ASISTENCIA"], ["Voluntario", "Turnos", "Visitas realizadas"],
        ...[...byVol.entries()].map(([id, v]) => [name(id) || "Usuario suprimido", v.total, v.visited]),
        [], ["CENSO"], ["Nombre", "Estado", "Esterilizado", "Oreja marcada", "Captura", "Esterilización", "Suelta", "Clínica", "Fallecimiento", "Causa"],
        ...c.map((x) => [x.name, STATUS[x.status] ?? x.status, x.sterilized ? "Sí" : "No", ({ left: "Izquierda", right: "Derecha", both: "Ambas" } as Record<string, string>)[x.ear_mark] ?? "", x.capture_date, x.sterilized_date, x.release_date, x.clinic, x.death_date, x.death_cause]),
        [], ["INCIDENCIAS"], ["Fecha", "Título", "Prioridad", "Estado"],
        ...inc.map((x) => [x.created_at.slice(0, 10), x.title, x.priority, x.status]),
      ];
      const blob = new Blob(["\uFEFF" + csv(rows)], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `informe-${colony.name.replace(/\s+/g, "-")}-${period === "year" ? month.slice(0, 4) : month}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success("Informe descargado");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SectionTitle>Informe de {colony.name}</SectionTitle>
      <div className="card-soft space-y-3 p-4">
        <div className="flex gap-2">
          {(["month", "year"] as const).map((p) => (
            <Button key={p} size="sm" variant={period === p ? "default" : "outline"} onClick={() => setPeriod(p)}>
              {p === "month" ? "Mensual" : "Anual"}
            </Button>
          ))}
        </div>
        <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        <p className="text-sm text-muted-foreground">Incluye censo y esterilización, asistencia de voluntarios e incidencias. Se abre con Excel.</p>
        <Button className="w-full" disabled={busy} onClick={exportCsv}><Download /> Descargar informe (Excel)</Button>
      </div>
    </>
  );
}
