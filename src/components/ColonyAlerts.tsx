import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Megaphone } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useProfileMap } from "@/lib/queries";
import { useLang, useT } from "@/lib/i18n";

function ago(iso: string, en: boolean) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return en ? `${Math.max(m, 0)} min ago` : `hace ${Math.max(m, 0)} min`;
  const h = Math.round(m / 60);
  if (h < 24) return en ? `${h} h ago` : `hace ${h} h`;
  const d = Math.round(h / 24);
  return en ? (d === 1 ? "yesterday" : `${d} days ago`) : d === 1 ? "ayer" : `hace ${d} días`;
}

export function ColonyAlerts({ colonyId, userId, isManager }: { colonyId: string; userId: string; isManager: boolean }) {
  const tr = useT();
  const en = useLang() === "en";
  const qc = useQueryClient();
  const name = useProfileMap();
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const q = useQuery({
    queryKey: ["colony-alerts", colonyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("colony_alerts")
        .select("*")
        .eq("colony_id", colonyId)
        .is("resolved_at", null)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["colony-alerts", colonyId] });
  const add = useMutation({
    mutationFn: async () => {
      const message = text.trim().slice(0, 300);
      if (!message) throw new Error(tr("Escribe el aviso primero", "Write the notice first"));
      const { error } = await supabase.from("colony_alerts").insert({ colony_id: colonyId, created_by: userId, message });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      setWriting(false);
      toast.success(tr("Aviso publicado", "Notice posted"));
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const resolve = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("colony_alerts")
        .update({ resolved_at: new Date().toISOString(), resolved_by: userId })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(tr("Aviso resuelto", "Notice resolved"));
      refresh();
      qc.invalidateQueries({ queryKey: ["colony-alerts-history", colonyId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const alerts = q.data ?? [];
  if (alerts.length === 0 && !isManager) return null;

  return (
    <section className="space-y-2">
      {alerts.map((a) => (
        <div key={a.id} className="card-soft flex gap-3 border-2 border-tomato bg-tomato/10 p-3">
          <Megaphone className="mt-0.5 size-5 shrink-0 text-tomato" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-tomato">{tr("Aviso de coordinación", "Coordination notice")}</p>
            <p className="whitespace-pre-wrap break-words font-semibold">{a.message}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {a.created_by ? `${name(a.created_by)} · ` : ""}{ago(a.created_at, en)}
            </p>
            {isManager && (
              <Button
                size="sm"
                variant="outline"
                className="mt-2"
                disabled={resolve.isPending}
                onClick={() => confirm(tr("¿Marcar este aviso como resuelto?", "Mark this notice as resolved?")) && resolve.mutate(a.id)}
              >
                <Check className="size-4" /> {tr("Marcar resuelto", "Mark resolved")}
              </Button>
            )}
          </div>
        </div>
      ))}
      {isManager && (writing ? (
        <div className="card-soft space-y-2 p-3">
          <Textarea
            autoFocus
            maxLength={300}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={tr("Ej.: Comedero 2 roto, no poner comida ahí.", "E.g.: Feeder 2 is broken, don't put food there.")}
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={() => add.mutate()} disabled={add.isPending}>{tr("Publicar aviso", "Post notice")}</Button>
            <Button size="sm" variant="ghost" onClick={() => setWriting(false)}>{tr("Cancelar", "Cancel")}</Button>
          </div>
        </div>
      ) : alerts.length < 2 ? (
        <Button variant="outline" size="sm" className="w-full" onClick={() => setWriting(true)}>
          <Megaphone className="size-4" /> {tr("+ Publicar aviso de colonia", "+ Post colony notice")}
        </Button>
      ) : (
        <p className="text-xs text-muted-foreground">{tr("Máximo 2 avisos activos. Resuelve uno para publicar otro.", "Maximum 2 active notices. Resolve one to post another.")}</p>
      ))}
    </section>
  );
}

export function ColonyAlertsHistory({ colonyId }: { colonyId: string }) {
  const name = useProfileMap();
  const q = useQuery({
    queryKey: ["colony-alerts-history", colonyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("colony_alerts")
        .select("*")
        .eq("colony_id", colonyId)
        .not("resolved_at", "is", null)
        .order("resolved_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });
  const d = (x: string) => new Date(x).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
  const rows = q.data ?? [];
  return (
    <div className="space-y-2">
      {rows.length === 0 && <p className="text-sm text-muted-foreground">No hay avisos resueltos.</p>}
      {rows.map((a) => (
        <div key={a.id} className="card-soft p-3">
          <p className="whitespace-pre-wrap break-words font-semibold">📢 {a.message}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Publicado {d(a.created_at)}{a.created_by ? ` por ${name(a.created_by)}` : ""} · Resuelto {d(a.resolved_at!)}{a.resolved_by ? ` por ${name(a.resolved_by)}` : ""}
          </p>
        </div>
      ))}
    </div>
  );
}
