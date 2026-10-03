import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquareText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SectionTitle } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useIsHidden, useProfileMap } from "@/lib/queries";
import { cn } from "@/lib/utils";

const ITEMS = [
  { key: "dry_food", label: "Pienso seco", emoji: "🥣" },
  { key: "wet_food", label: "Comida húmeda", emoji: "🥫" },
  { key: "water", label: "Agua", emoji: "💧" },
  { key: "litter", label: "Arena / limpieza", emoji: "🧹" },
] as const;

const LEVELS = [
  { key: "ok", label: "Suficiente", on: "bg-mint text-mint-foreground", dot: "bg-mint" },
  { key: "low", label: "Queda poco", on: "bg-sun text-sun-foreground", dot: "bg-sun" },
  { key: "out", label: "Agotado", on: "bg-tomato text-primary-foreground", dot: "bg-tomato" },
] as const;

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "ahora mismo";
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

export function SupplyLights({ colonyId, userId }: { colonyId: string; userId: string }) {
  const qc = useQueryClient();
  const name = useProfileMap();
  const isHidden = useIsHidden();
  const q = useQuery({
    queryKey: ["supplies", colonyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("colony_supplies").select("*").eq("colony_id", colonyId);
      if (error) throw error;
      return data;
    },
  });
  const set = useMutation({
    mutationFn: async ({ item, level }: { item: string; level: string }) => {
      const { error } = await supabase.from("colony_supplies").upsert(
        { colony_id: colonyId, item, level, updated_by: userId, updated_at: new Date().toISOString() },
        { onConflict: "colony_id,item" },
      );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["supplies", colonyId] }),
    onError: (e: Error) => toast.error(e.message),
  });
  const map = new Map((q.data ?? []).map((r) => [r.item, r]));
  const alerts = ITEMS.filter((i) => map.get(i.key)?.level && map.get(i.key)?.level !== "ok");

  return (
    <>
      <SectionTitle>Suministros</SectionTitle>
      {alerts.length > 0 && (
        <p className="mb-2 rounded-xl border-2 border-tomato bg-tomato/10 px-3 py-2 text-sm font-bold text-tomato">
          ⚠️ Hay que reponer: {alerts.map((a) => a.label.toLowerCase()).join(", ")}
        </p>
      )}
      <div className="card-soft divide-y divide-foreground/10 p-2">
        {ITEMS.map((it) => {
          const row = map.get(it.key);
          const level = row?.level ?? "ok";
          return (
            <div key={it.key} className="px-2 py-2.5">
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <p className="font-semibold">{it.emoji} {it.label}</p>
                {row && (
                  <p className="truncate text-xs text-muted-foreground">
                    {ago(row.updated_at)}{row.updated_by && !isHidden(row.updated_by) ? ` · ${name(row.updated_by)}` : ""}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {LEVELS.map((l) => (
                  <button
                    key={l.key}
                    disabled={set.isPending}
                    onClick={() => level !== l.key && set.mutate({ item: it.key, level: l.key })}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-bold transition-colors",
                      level === l.key ? l.on : "bg-secondary text-muted-foreground",
                    )}
                  >
                    {level !== l.key && <span className={cn("size-2 rounded-full", l.dot)} />}
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function HandoverNotes({ colonyId, userId, isAdmin }: { colonyId: string; userId: string; isAdmin: boolean }) {
  const qc = useQueryClient();
  const name = useProfileMap();
  const isHidden = useIsHidden();
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const q = useQuery({
    queryKey: ["notes", colonyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("colony_notes")
        .select("*")
        .eq("colony_id", colonyId)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["notes", colonyId] });
  const add = useMutation({
    mutationFn: async () => {
      const body = text.trim();
      if (!body) throw new Error("Escribe algo primero");
      const { error } = await supabase.from("colony_notes").insert({ colony_id: colonyId, author_id: userId, body: body.slice(0, 500) });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      setWriting(false);
      toast.success("Nota guardada para el relevo");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("colony_notes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });
  const notes = q.data ?? [];

  return (
    <>
      <SectionTitle>Avisos para el relevo</SectionTitle>
      <div className="space-y-2">
        {notes.map((n) => (
          <div key={n.id} className="card-soft flex gap-3 border-l-4 border-sun p-3">
            <MessageSquareText className="mt-0.5 size-5 shrink-0 text-sun" />
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-wrap break-words font-semibold">{n.body}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {n.author_id && !isHidden(n.author_id) ? `${name(n.author_id)} · ` : ""}{ago(n.created_at)}
              </p>
            </div>
            {(n.author_id === userId || isAdmin) && (
              <button aria-label="Quitar aviso" className="self-start p-1 text-muted-foreground" onClick={() => del.mutate(n.id)}>
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
        ))}
        {notes.length === 0 && !writing && (
          <p className="text-sm text-muted-foreground">No hay avisos. Los avisos desaparecen solos a las 48 horas.</p>
        )}
        {writing ? (
          <div className="card-soft space-y-2 p-3">
            <Textarea
              autoFocus
              maxLength={500}
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ej.: El gato negro no ha bajado a comer, estad atentos."
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={() => add.mutate()} disabled={add.isPending}>Guardar aviso</Button>
              <Button size="sm" variant="ghost" onClick={() => setWriting(false)}>Cancelar</Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" className="w-full" onClick={() => setWriting(true)}>+ Dejar nota para el relevo</Button>
        )}
      </div>
    </>
  );
}
