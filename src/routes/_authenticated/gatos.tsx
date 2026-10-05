import { createFileRoute, Link } from "@tanstack/react-router";
import { useT, useLabels, useDateLocale, useLang, setLang } from "@/lib/i18n";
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
import { CatDetail } from "@/components/CatDetail";

type CatRow = Tables<"colony_cats">;

const STATUS: Record<string, { label: string; en: string; tone: string }> = {
  resident: { label: "En la colonia", en: "At the colony", tone: "bg-mint/20 text-mint" },
  treatment: { label: "En tratamiento", en: "In treatment", tone: "bg-sun/30 text-sun-foreground" },
  adopted: { label: "Adoptado / acogida", en: "Adopted / fostered", tone: "bg-sky/20 text-sky" },
  missing: { label: "Desaparecido", en: "Missing", tone: "bg-tomato/15 text-tomato" },
  deceased: { label: "🌈 En el arcoíris", en: "🌈 Over the rainbow bridge", tone: "bg-secondary text-muted-foreground" },
};
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString(typeof document !== "undefined" && document.documentElement.lang === "en" ? "en-GB" : "es-ES") : null);
const GENDER: Record<string, string> = { male: "Macho", female: "Hembra", unknown: "Sexo desconocido" };
const GENDER_EN: Record<string, string> = { male: "Male", female: "Female", unknown: "Unknown sex" };
export const EAR: Record<string, { es: string; en: string }> = {
  none: { es: "Sin marca", en: "No mark" },
  left: { es: "Oreja izquierda", en: "Left ear" },
  right: { es: "Oreja derecha", en: "Right ear" },
  both: { es: "Ambas orejas", en: "Both ears" },
};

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
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const { colony, isManager: isAdmin, userId } = useShell();
  const en = useLang() === "en";
  const [filter, setFilter] = useState<"all" | "resident" | "attention" | "rainbow">("all");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<CatRow | "new" | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["cats", colony.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("colony_cats").select("*").eq("colony_id", colony.id).order("name");
      if (error) throw error;
      return data;
    },
  });
  const all = q.data ?? [];
  const viewCat = viewing ? all.find((c) => c.id === viewing) ?? null : null;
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
      <Link to="/hoy" className="relative z-10 mt-6 mb-1 inline-flex items-center gap-1.5 rounded-full bg-card px-4 py-2 text-sm font-bold text-foreground shadow-sm ring-1 ring-border transition-transform active:translate-y-0.5">
        <ArrowLeft className="size-4" /> {tr("Volver a Hoy", "Back to Today")}
      </Link>
      <SectionTitle right={<span className="font-display text-sm font-semibold text-muted-foreground">{living.length}</span>}>
        {tr("Gatos de", "Cats of")} {colony.name}
      </SectionTitle>
      {cer.length > 0 && (
        <div className="card-soft mb-3 p-3">
          <div className="flex items-center justify-between text-sm font-bold">
            <span>{tr("Campaña CER · esterilización", "TNR campaign · neutering")}</span>
            <span className={sterPct >= 80 ? "text-mint" : "text-tomato"}>{sterPct}%</span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-mint" style={{ width: `${sterPct}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{sterCount} {tr("de", "of")} {cer.length} {tr("gatos en campaña CER esterilizados", "TNR cats neutered")}</p>
        </div>
      )}
      <Input className="mb-3" placeholder={tr("Buscar por nombre o color…", "Search by name or colour…")} value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="mb-3 flex gap-2 overflow-x-auto">
        {([["all", tr("Todos", "All")], ["resident", tr("En la colonia", "At the colony")], ["attention", tr("Necesitan atención", "Need care")], ["rainbow", tr("🌈 Arcoíris", "🌈 Rainbow")]] as const).map(([k, l]) => (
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
        <Button className="mb-3 w-full" onClick={() => setEditing("new")}>{tr("+ Añadir gato", "+ Add cat")}</Button>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((c) => (
          <CatCard key={c.id} cat={c} isAdmin={isAdmin} onEdit={() => setEditing(c)} onOpen={() => setViewing(c.id)} />
        ))}
      </div>
      {!q.isLoading && list.length === 0 && <Empty>{tr("No hay gatos en esta lista todavía.", "No cats in this list yet.")}</Empty>}
      {viewCat && (() => {
        const st = STATUS[viewCat.status] ?? { label: "En la colonia", en: "At the colony", tone: "bg-mint/20 text-mint" };
        return (
          <CatDetail
            cat={viewCat} colonyName={colony.name} userId={userId} isManager={isAdmin}
            statusLabel={en ? st.en : st.label} statusTone={st.tone}
            genderLabel={(en ? GENDER_EN : GENDER)[viewCat.gender] ?? ""}
            fmt={fmt}
            onEdit={() => { setViewing(null); setEditing(viewCat); }}
            onClose={() => setViewing(null)}
          />
        );
      })()}
      {editing && <CatDialog colonyId={colony.id} cat={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function CatCard({ cat, isAdmin, onEdit, onOpen }: { cat: CatRow; isAdmin: boolean; onEdit: () => void; onOpen: () => void }) {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const en = useLang() === "en";
  const url = usePhoto(cat.photo_url);
  const st = STATUS[cat.status] ?? { label: "En la colonia", en: "At the colony", tone: "bg-mint/20 text-mint" };
  return (
    <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === "Enter" && onOpen()} className="card-soft cursor-pointer overflow-hidden">
      <div className="grid aspect-[4/3] place-items-center bg-secondary">
        {url ? <img src={url} alt={cat.name} className="size-full object-cover" /> : <Cat className="size-12 text-muted-foreground" />}
      </div>
      <div className="space-y-1.5 p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="font-display text-lg leading-tight font-semibold">{cat.name}</p>
          {isAdmin && (
            <button aria-label={tr("Editar gato", "Edit cat")} onClick={(e) => { e.stopPropagation(); onEdit(); }} className="p-1 text-muted-foreground"><Pencil className="size-4" /></button>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", st.tone)}>{en ? st.en : st.label}</span>
          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", cat.sterilized ? "bg-mint/20 text-mint" : "bg-tomato/15 text-tomato")}>
            {cat.sterilized ? tr("Esterilizado", "Neutered") : tr("Sin esterilizar", "Not neutered")}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">{[(en ? GENDER_EN : GENDER)[cat.gender], cat.color_pattern, cat.ear_mark && cat.ear_mark !== "none" ? `✂️ ${en ? EAR[cat.ear_mark]?.en : EAR[cat.ear_mark]?.es}` : null].filter(Boolean).join(" · ")}</p>
        {(cat.capture_date || cat.sterilized_date || cat.release_date) && (
          <p className="text-xs text-muted-foreground">
            {tr("CER", "TNR")}: {[cat.capture_date && `${tr("captura", "trapped")} ${fmt(cat.capture_date)}`, cat.sterilized_date && `${tr("esterilizado", "neutered")} ${fmt(cat.sterilized_date)}`, cat.release_date && `${tr("suelta", "released")} ${fmt(cat.release_date)}`, cat.clinic].filter(Boolean).join(" · ")}
          </p>
        )}
        {cat.status === "deceased" && (
          <p className="text-xs text-muted-foreground">{tr("Falleció", "Died")} {fmt(cat.death_date) ?? ""}{cat.death_cause ? ` · ${cat.death_cause}` : ""}</p>
        )}
        {cat.notes && <p className="line-clamp-2 whitespace-pre-wrap text-sm">{cat.notes}</p>}
        <p className="text-xs font-bold text-primary">{tr("Ver ficha completa →", "See full profile →")}</p>
      </div>
    </div>
  );
}

function CatDialog({ colonyId, cat, onClose }: { colonyId: string; cat: CatRow | null; onClose: () => void }) {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const en = useLang() === "en";
  const qc = useQueryClient();
  const [f, setF] = useState({
    name: cat?.name ?? "",
    status: cat?.status ?? "resident",
    gender: cat?.gender ?? "unknown",
    sterilized: cat?.sterilized ?? false,
    color_pattern: cat?.color_pattern ?? "",
    ear_mark: cat?.ear_mark ?? "none",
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
      if (!f.name.trim()) throw new Error(tr("Pon un nombre o apodo", "Enter a name or nickname"));
      let photo_url = cat?.photo_url ?? null;
      if (file) {
        const ext = file.name.split(".").pop() || "jpg";
        const path = `${colonyId}/cats/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("incident-photos").upload(path, file);
        if (error) throw error;
        photo_url = path;
      }
      const cerOn = f.cer_enabled;
      if (tDraft.description.trim() && tDraft.end_date && tDraft.end_date < tDraft.start_date) throw new Error(tr("La fecha de fin del tratamiento es anterior al inicio", "Treatment end date is before the start"));
      const row = {
        colony_id: colonyId,
        name: f.name.trim().slice(0, 80),
        status: f.status,
        gender: f.gender,
        sterilized: f.sterilized,
        color_pattern: f.color_pattern.trim().slice(0, 100) || null,
        ear_mark: f.ear_mark,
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
      toast.success(cat ? tr("Ficha actualizada", "Profile updated") : tr("Gato añadido", "Cat added"));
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
      toast.success(tr("Ficha eliminada", "Profile deleted"));
      done();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const img = preview ?? current;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-background">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{cat ? tr("Editar gato", "Edit cat") : tr("Nuevo gato", "New cat")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{tr("Foto", "Photo")}</span>
            {img && <img src={img} alt="" className="mb-2 aspect-[4/3] w-full rounded-xl object-cover" />}
            <Input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{tr("Nombre o apodo", "Name or nickname")}</span>
            <Input value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="mb-1 block text-sm font-semibold">{tr("Estado", "Status")}</span>
              <Select value={f.status} onValueChange={(v) => setF({ ...f, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{en ? v.en : v.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <span className="mb-1 block text-sm font-semibold">{tr("Sexo", "Sex")}</span>
              <Select value={f.gender} onValueChange={(v) => setF({ ...f, gender: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">{tr("Macho", "Male")}</SelectItem>
                  <SelectItem value="female">{tr("Hembra", "Female")}</SelectItem>
                  <SelectItem value="unknown">{tr("Desconocido", "Unknown")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <label className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2.5">
            <span className="font-semibold">{tr("Esterilizado (oreja marcada)", "Neutered (ear-tipped)")}</span>
            <Switch checked={f.sterilized} onCheckedChange={(v) => setF({ ...f, sterilized: v })} />
          </label>
          <div>
            <span className="mb-1 block text-sm font-semibold">{tr("Oreja marcada", "Ear-tipped ear")}</span>
            <Select value={f.ear_mark} onValueChange={(v) => setF({ ...f, ear_mark: v, sterilized: v !== "none" ? true : f.sterilized })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(EAR).map(([k, v]) => <SelectItem key={k} value={k}>{en ? v.en : v.es}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{tr("Color / pelaje", "Colour / coat")}</span>
            <Input value={f.color_pattern} maxLength={100} placeholder={tr("Atigrado, negro, carey…", "Tabby, black, tortoiseshell…")} onChange={(e) => setF({ ...f, color_pattern: e.target.value })} />
          </label>
          {f.status === "deceased" && (
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-secondary p-3">
              <label><span className="mb-1 block text-sm font-semibold">{tr("Fecha de fallecimiento", "Date of death")}</span>
                <Input type="date" value={f.death_date} onChange={(e) => setF({ ...f, death_date: e.target.value })} /></label>
              <label><span className="mb-1 block text-sm font-semibold">{tr("Causa", "Cause")}</span>
                <Input value={f.death_cause} maxLength={200} onChange={(e) => setF({ ...f, death_cause: e.target.value })} /></label>
            </div>
          )}
          <div className="rounded-xl bg-secondary p-3">
            <label className="flex items-center justify-between">
              <span className="text-sm font-bold">{tr("Incluir en campaña CER", "Include in TNR campaign")}</span>
              <Switch checked={f.cer_enabled} onCheckedChange={(v) => setF({ ...f, cer_enabled: v })} />
            </label>
            {f.cer_enabled && <div className="mt-2 grid grid-cols-2 gap-2">
              <label><span className="mb-1 block text-xs font-semibold">{tr("Captura", "Trapped")}</span>
                <Input type="date" value={f.capture_date} onChange={(e) => setF({ ...f, capture_date: e.target.value })} /></label>
              <label><span className="mb-1 block text-xs font-semibold">{tr("Esterilización", "Neutered")}</span>
                <Input type="date" value={f.sterilized_date} onChange={(e) => setF({ ...f, sterilized_date: e.target.value, sterilized: e.target.value ? true : f.sterilized })} /></label>
              <label><span className="mb-1 block text-xs font-semibold">{tr("Suelta", "Released")}</span>
                <Input type="date" value={f.release_date} onChange={(e) => setF({ ...f, release_date: e.target.value })} /></label>
              <label><span className="mb-1 block text-xs font-semibold">{tr("Clínica", "Clinic")}</span>
                <Input value={f.clinic} maxLength={120} onChange={(e) => setF({ ...f, clinic: e.target.value })} /></label>
            </div>}
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{tr("Notas", "Notes")}</span>
            <Textarea rows={3} maxLength={1000} value={f.notes} placeholder={tr("Carácter, cuidados…", "Temperament, care…")} onChange={(e) => setF({ ...f, notes: e.target.value })} />
          </label>
          <Treatments cat={cat} draft={tDraft} setDraft={setTDraft} />
          <div className="flex gap-2">
            <Button className="flex-1" disabled={save.isPending} onClick={() => save.mutate()}>{tr("Guardar", "Save")}</Button>
            {cat && (
              <Button
                variant="outline"
                aria-label={tr("Eliminar ficha", "Delete profile")}
                disabled={del.isPending}
                onClick={() => confirm(tr(`¿Eliminar la ficha de ${cat.name}?`, `Delete ${cat.name}'s profile?`)) && del.mutate()}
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
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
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
      if (!cat) throw new Error(tr("Guarda primero la ficha", "Save the profile first"));
      if (!f.description.trim()) throw new Error(tr("Describe la pauta", "Describe the treatment"));
      if (f.end_date && f.end_date < f.start_date) throw new Error(tr("La fecha de fin es anterior al inicio", "End date is before the start"));
      const { error } = await supabase.from("cat_treatments").insert({
        cat_id: cat.id, colony_id: cat.colony_id, description: f.description.trim().slice(0, 200),
        start_date: f.start_date, end_date: f.end_date || null,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(tr("Tratamiento añadido: aparecerá en Hoy", "Treatment added: it will show in Today")); setF({ ...f, description: "" }); refresh(); },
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
      <p className="text-sm font-bold">💊 {tr("Tratamientos (aparecen como tarea en Hoy)", "Treatments (shown as tasks in Today)")}</p>
      {(q.data ?? []).map((t) => (
        <div key={t.id} className="flex items-center justify-between gap-2 text-sm">
          <span><b>{t.description}</b> · {fmt(t.start_date)} → {fmt(t.end_date) ?? tr("continuo", "ongoing")}</span>
          <button aria-label={tr("Eliminar tratamiento", "Delete treatment")} onClick={() => del.mutate(t.id)} className="p-1 text-muted-foreground"><Trash2 className="size-4" /></button>
        </div>
      ))}
      <Input placeholder={tr("Antibiótico en paté, 1 vez al día", "Antibiotic in pâté, once a day")} maxLength={200} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <div className="grid grid-cols-2 gap-2">
        <div><span className="mb-1 block text-xs font-semibold">{tr("Desde", "From")}</span>
          <Input type="date" value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value, end_date: f.end_date && f.end_date < e.target.value ? e.target.value : f.end_date })} /></div>
        <div><span className="mb-1 block text-xs font-semibold">{tr("Hasta (vacío = sin fin)", "Until (empty = no end)")}</span>
          <Input type="date" min={f.start_date} value={f.end_date} disabled={f.noEnd} onChange={(e) => setF({ ...f, end_date: e.target.value })} /></div>
      </div>
      <label className="flex items-center justify-between text-sm font-semibold">
        <span>{tr("Sin fecha de fin (continuo)", "No end date (ongoing)")}</span>
        <Switch checked={f.noEnd} onCheckedChange={(v) => setF({ ...f, noEnd: v, end_date: v ? "" : f.start_date })} />
      </label>
      {cat ? (
        <Button size="sm" variant="outline" disabled={add.isPending} onClick={() => add.mutate()}>{tr("+ Añadir tratamiento", "+ Add treatment")}</Button>
      ) : (
        <p className="text-xs text-muted-foreground">{tr("Se guardará al pulsar «Guardar».", "It will be saved when you press Save.")}</p>
      )}
    </div>
  );
}
