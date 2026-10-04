import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Cat, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { AppShell, Empty, SectionTitle, useShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type CatRow = Tables<"colony_cats">;

const STATUS: Record<string, { label: string; tone: string }> = {
  resident: { label: "En la colonia", tone: "bg-mint/20 text-mint" },
  treatment: { label: "En tratamiento", tone: "bg-sun/30 text-sun-foreground" },
  adopted: { label: "Adoptado / acogida", tone: "bg-sky/20 text-sky" },
  missing: { label: "Desaparecido", tone: "bg-tomato/15 text-tomato" },
  deceased: { label: "🌈 En el arcoíris", tone: "bg-secondary text-muted-foreground" },
};
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("es-ES") : null);
const GENDER: Record<string, string> = { male: "Macho", female: "Hembra", unknown: "Sexo desconocido" };

export const Route = createFileRoute("/_authenticated/gatos")({
  head: () => ({
    meta: [
      { title: "Gatos de la colonia — Colonias" },
      { name: "description", content: "Fichas con foto, estado y notas de los gatos de tu colonia." },
      { property: "og:title", content: "Gatos de la colonia — Colonias" },
      { property: "og:description", content: "Fichas con foto, estado y notas de los gatos de tu colonia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <AppShell>
      <Cats />
    </AppShell>
  ),
});

function usePhoto(path: string | null) {
  return useQuery({
    queryKey: ["cat-photo", path],
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("incident-photos").createSignedUrl(path!, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  }).data;
}

function Cats() {
  const { colony, isManager: isAdmin } = useShell();
  const [filter, setFilter] = useState<"all" | "resident" | "attention" | "rainbow">("all");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<CatRow | "new" | null>(null);
  const q = useQuery({
    queryKey: ["cats", colony.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("colony_cats").select("*").eq("colony_id", colony.id).order("name");
      if (error) throw error;
      return data;
    },
  });
  const all = q.data ?? [];
  const term = search.trim().toLowerCase();
  const list = all
    .filter((c) =>
      filter === "rainbow" ? c.status === "deceased"
      : c.status === "deceased" ? false
      : filter === "all" ? true : filter === "resident" ? c.status === "resident" : c.status === "treatment" || c.status === "missing",
    )
    .filter((c) => !term || c.name.toLowerCase().includes(term) || (c.color_pattern ?? "").toLowerCase().includes(term));
  const living = all.filter((c) => c.status === "resident" || c.status === "treatment" || c.status === "missing");
  const cer = living.filter((c) => c.cer_enabled);
  const sterCount = cer.filter((c) => c.sterilized).length;
  const sterPct = cer.length ? Math.round((sterCount / cer.length) * 100) : 0;

  return (
    <>
      <Link to="/hoy" className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground">
        <ArrowLeft className="size-4" /> Volver a Hoy
      </Link>
      <SectionTitle right={<span className="font-display text-sm font-semibold text-muted-foreground">{living.length}</span>}>
        Gatos de {colony.name}
      </SectionTitle>
      {cer.length > 0 && (
        <div className="card-soft mb-3 p-3">
          <div className="flex items-center justify-between text-sm font-bold">
            <span>Campaña CER · esterilización</span>
            <span className={sterPct >= 80 ? "text-mint" : "text-tomato"}>{sterPct}%</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-mint" style={{ width: `${sterPct}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{sterCount} de {cer.length} gatos en campaña CER esterilizados</p>
        </div>
      )}
      <Input className="mb-3" placeholder="Buscar por nombre o color…" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="mb-3 flex gap-2 overflow-x-auto">
        {([["all", "Todos"], ["resident", "En la colonia"], ["attention", "Necesitan atención"], ["rainbow", "🌈 Arcoíris"]] as const).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={cn("shrink-0 rounded-full px-3 py-1.5 text-sm font-bold", filter === k ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground")}
          >
            {l}
          </button>
        ))}
      </div>
      {isAdmin && (
        <Button className="mb-3 w-full" onClick={() => setEditing("new")}>+ Añadir gato</Button>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((c) => (
          <CatCard key={c.id} cat={c} isAdmin={isAdmin} onEdit={() => setEditing(c)} />
        ))}
      </div>
      {!q.isLoading && list.length === 0 && <Empty>No hay gatos en esta lista todavía.</Empty>}
      {editing && <CatDialog colonyId={colony.id} cat={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function CatCard({ cat, isAdmin, onEdit }: { cat: CatRow; isAdmin: boolean; onEdit: () => void }) {
  const url = usePhoto(cat.photo_url);
  const st = STATUS[cat.status] ?? { label: "En la colonia", tone: "bg-mint/20 text-mint" };
  return (
    <div className="card-soft overflow-hidden">
      <div className="grid aspect-[4/3] place-items-center bg-secondary">
        {url ? <img src={url} alt={cat.name} className="size-full object-cover" /> : <Cat className="size-12 text-muted-foreground" />}
      </div>
      <div className="space-y-1.5 p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="font-display text-lg leading-tight font-semibold">{cat.name}</p>
          {isAdmin && (
            <button aria-label="Editar gato" onClick={onEdit} className="p-1 text-muted-foreground"><Pencil className="size-4" /></button>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", st.tone)}>{st.label}</span>
          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", cat.sterilized ? "bg-mint/20 text-mint" : "bg-tomato/15 text-tomato")}>
            {cat.sterilized ? "Esterilizado" : "Sin esterilizar"}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">{[GENDER[cat.gender], cat.color_pattern].filter(Boolean).join(" · ")}</p>
        {(cat.capture_date || cat.sterilized_date || cat.release_date) && (
          <p className="text-xs text-muted-foreground">
            CER: {[cat.capture_date && `captura ${fmt(cat.capture_date)}`, cat.sterilized_date && `esterilizado ${fmt(cat.sterilized_date)}`, cat.release_date && `suelta ${fmt(cat.release_date)}`, cat.clinic].filter(Boolean).join(" · ")}
          </p>
        )}
        {cat.status === "deceased" && (
          <p className="text-xs text-muted-foreground">Falleció {fmt(cat.death_date) ?? ""}{cat.death_cause ? ` · ${cat.death_cause}` : ""}</p>
        )}
        {cat.notes && <p className="whitespace-pre-wrap text-sm">{cat.notes}</p>}
      </div>
    </div>
  );
}

function CatDialog({ colonyId, cat, onClose }: { colonyId: string; cat: CatRow | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    name: cat?.name ?? "",
    status: cat?.status ?? "resident",
    gender: cat?.gender ?? "unknown",
    sterilized: cat?.sterilized ?? false,
    color_pattern: cat?.color_pattern ?? "",
    notes: cat?.notes ?? "",
    capture_date: cat?.capture_date ?? "",
    clinic: cat?.clinic ?? "",
    sterilized_date: cat?.sterilized_date ?? "",
    release_date: cat?.release_date ?? "",
    death_date: cat?.death_date ?? "",
    death_cause: cat?.death_cause ?? "",
    cer_enabled: cat?.cer_enabled ?? false,
  });
  const todayIso = new Date().toISOString().slice(0, 10);
  const [tDraft, setTDraft] = useState<TDraft>({ description: "", start_date: todayIso, end_date: todayIso, noEnd: false });
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const current = usePhoto(cat?.photo_url ?? null);
  useEffect(() => {
    if (!file) return setPreview(null);
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  const done = () => {
    qc.invalidateQueries({ queryKey: ["cats", colonyId] });
    onClose();
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!f.name.trim()) throw new Error("Pon un nombre o apodo");
      let photo_url = cat?.photo_url ?? null;
      if (file) {
        const ext = file.name.split(".").pop() || "jpg";
        const path = `${colonyId}/cats/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("incident-photos").upload(path, file);
        if (error) throw error;
        photo_url = path;
      }
      const cerOn = f.cer_enabled;
      if (tDraft.description.trim() && tDraft.end_date && tDraft.end_date < tDraft.start_date) throw new Error("La fecha de fin del tratamiento es anterior al inicio");
      const row = {
        colony_id: colonyId,
        name: f.name.trim().slice(0, 80),
        status: f.status,
        gender: f.gender,
        sterilized: f.sterilized,
        color_pattern: f.color_pattern.trim().slice(0, 100) || null,
        notes: f.notes.trim().slice(0, 1000) || null,
        photo_url,
        cer_enabled: cerOn,
        capture_date: cerOn ? f.capture_date || null : null,
        clinic: cerOn ? f.clinic.trim().slice(0, 120) || null : null,
        sterilized_date: cerOn ? f.sterilized_date || null : null,
        release_date: cerOn ? f.release_date || null : null,
        death_date: f.status === "deceased" ? f.death_date || null : null,
        death_cause: f.status === "deceased" ? f.death_cause.trim().slice(0, 200) || null : null,
      };
      let catId = cat?.id;
      if (cat) {
        const { error } = await supabase.from("colony_cats").update(row).eq("id", cat.id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("colony_cats").insert(row).select("id").single();
        if (error) throw error;
        catId = data.id;
      }
      if (tDraft.description.trim() && catId) {
        const { error } = await supabase.from("cat_treatments").insert({
          cat_id: catId, colony_id: colonyId, description: tDraft.description.trim().slice(0, 200),
          start_date: tDraft.start_date, end_date: tDraft.end_date || null,
        });
        if (error) throw error;
        qc.invalidateQueries({ queryKey: ["cat_treatments", catId] });
        qc.invalidateQueries({ queryKey: ["treatments_today", colonyId] });
      }
    },
    onSuccess: () => {
      toast.success(cat ? "Ficha actualizada" : "Gato añadido");
      done();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("colony_cats").delete().eq("id", cat!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Ficha eliminada");
      done();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const img = preview ?? current;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-background">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{cat ? "Editar gato" : "Nuevo gato"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Foto</span>
            {img && <img src={img} alt="" className="mb-2 aspect-[4/3] w-full rounded-xl object-cover" />}
            <Input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Nombre o apodo</span>
            <Input value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="mb-1 block text-sm font-semibold">Estado</span>
              <Select value={f.status} onValueChange={(v) => setF({ ...f, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <span className="mb-1 block text-sm font-semibold">Sexo</span>
              <Select value={f.gender} onValueChange={(v) => setF({ ...f, gender: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Macho</SelectItem>
                  <SelectItem value="female">Hembra</SelectItem>
                  <SelectItem value="unknown">Desconocido</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <label className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2.5">
            <span className="font-semibold">Esterilizado (oreja marcada)</span>
            <Switch checked={f.sterilized} onCheckedChange={(v) => setF({ ...f, sterilized: v })} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Color / pelaje</span>
            <Input value={f.color_pattern} maxLength={100} placeholder="Atigrado, negro, carey…" onChange={(e) => setF({ ...f, color_pattern: e.target.value })} />
          </label>
          {f.status === "deceased" && (
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-secondary p-3">
              <label><span className="mb-1 block text-sm font-semibold">Fecha de fallecimiento</span>
                <Input type="date" value={f.death_date} onChange={(e) => setF({ ...f, death_date: e.target.value })} /></label>
              <label><span className="mb-1 block text-sm font-semibold">Causa</span>
                <Input value={f.death_cause} maxLength={200} onChange={(e) => setF({ ...f, death_cause: e.target.value })} /></label>
            </div>
          )}
          <div className="rounded-xl bg-secondary p-3">
            <label className="flex items-center justify-between">
              <span className="text-sm font-bold">Incluir en campaña CER</span>
              <Switch checked={f.cer_enabled} onCheckedChange={(v) => setF({ ...f, cer_enabled: v })} />
            </label>
            {f.cer_enabled && <div className="mt-2 grid grid-cols-2 gap-2">
              <label><span className="mb-1 block text-xs font-semibold">Captura</span>
                <Input type="date" value={f.capture_date} onChange={(e) => setF({ ...f, capture_date: e.target.value })} /></label>
              <label><span className="mb-1 block text-xs font-semibold">Esterilización</span>
                <Input type="date" value={f.sterilized_date} onChange={(e) => setF({ ...f, sterilized_date: e.target.value, sterilized: e.target.value ? true : f.sterilized })} /></label>
              <label><span className="mb-1 block text-xs font-semibold">Suelta</span>
                <Input type="date" value={f.release_date} onChange={(e) => setF({ ...f, release_date: e.target.value })} /></label>
              <label><span className="mb-1 block text-xs font-semibold">Clínica</span>
                <Input value={f.clinic} maxLength={120} onChange={(e) => setF({ ...f, clinic: e.target.value })} /></label>
            </div>}
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Notas</span>
            <Textarea rows={3} maxLength={1000} value={f.notes} placeholder="Carácter, cuidados…" onChange={(e) => setF({ ...f, notes: e.target.value })} />
          </label>
          <Treatments cat={cat} draft={tDraft} setDraft={setTDraft} />
          <div className="flex gap-2">
            <Button className="flex-1" disabled={save.isPending} onClick={() => save.mutate()}>Guardar</Button>
            {cat && (
              <Button
                variant="outline"
                aria-label="Eliminar ficha"
                disabled={del.isPending}
                onClick={() => confirm(`¿Eliminar la ficha de ${cat.name}?`) && del.mutate()}
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

type TDraft = { description: string; start_date: string; end_date: string; noEnd: boolean };

function Treatments({ cat, draft: f, setDraft: setF }: { cat: CatRow | null; draft: TDraft; setDraft: (d: TDraft) => void }) {
  const qc = useQueryClient();
  const key = ["cat_treatments", cat?.id];
  const q = useQuery({
    queryKey: key,
    enabled: !!cat,
    queryFn: async () => {
      const { data, error } = await supabase.from("cat_treatments").select("*").eq("cat_id", cat!.id).order("start_date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    if (cat) qc.invalidateQueries({ queryKey: ["treatments_today", cat.colony_id] });
  };
  const add = useMutation({
    mutationFn: async () => {
      if (!cat) throw new Error("Guarda primero la ficha");
      if (!f.description.trim()) throw new Error("Describe la pauta");
      if (f.end_date && f.end_date < f.start_date) throw new Error("La fecha de fin es anterior al inicio");
      const { error } = await supabase.from("cat_treatments").insert({
        cat_id: cat.id, colony_id: cat.colony_id, description: f.description.trim().slice(0, 200),
        start_date: f.start_date, end_date: f.end_date || null,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Tratamiento añadido: aparecerá en Hoy"); setF({ ...f, description: "" }); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("cat_treatments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="space-y-2 rounded-xl border-2 border-sun p-3">
      <p className="text-sm font-bold">💊 Tratamientos (aparecen como tarea en Hoy)</p>
      {(q.data ?? []).map((t) => (
        <div key={t.id} className="flex items-center justify-between gap-2 text-sm">
          <span><b>{t.description}</b> · {fmt(t.start_date)} → {fmt(t.end_date) ?? "continuo"}</span>
          <button aria-label="Eliminar tratamiento" onClick={() => del.mutate(t.id)} className="p-1 text-muted-foreground"><Trash2 className="size-4" /></button>
        </div>
      ))}
      <Input placeholder="Antibiótico en paté, 1 vez al día" maxLength={200} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <div className="grid grid-cols-2 gap-2">
        <div><span className="mb-1 block text-xs font-semibold">Desde</span>
          <Input type="date" value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value, end_date: f.end_date && f.end_date < e.target.value ? e.target.value : f.end_date })} /></div>
        <div><span className="mb-1 block text-xs font-semibold">Hasta (vacío = sin fin)</span>
          <Input type="date" min={f.start_date} value={f.end_date} disabled={!f.end_date && f.noEnd} onChange={(e) => setF({ ...f, end_date: e.target.value })} /></div>
      </div>
      <label className="flex items-center justify-between text-sm font-semibold">
        <span>Sin fecha de fin (continuo)</span>
        <Switch checked={f.noEnd} onCheckedChange={(v) => setF({ ...f, noEnd: v, end_date: v ? "" : f.start_date })} />
      </label>
      {cat ? (
        <Button size="sm" variant="outline" disabled={add.isPending} onClick={() => add.mutate()}>+ Añadir tratamiento</Button>
      ) : (
        <p className="text-xs text-muted-foreground">Se guardará al pulsar «Guardar».</p>
      )}
    </div>
  );
}
