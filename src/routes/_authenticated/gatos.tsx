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
};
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
  const [filter, setFilter] = useState<"all" | "resident" | "attention">("all");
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
      filter === "all" ? true : filter === "resident" ? c.status === "resident" : c.status === "treatment" || c.status === "missing",
    )
    .filter((c) => !term || c.name.toLowerCase().includes(term) || (c.color_pattern ?? "").toLowerCase().includes(term));

  return (
    <>
      <Link to="/hoy" className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground">
        <ArrowLeft className="size-4" /> Volver a Hoy
      </Link>
      <SectionTitle right={<span className="font-display text-sm font-semibold text-muted-foreground">{all.length}</span>}>
        Gatos de {colony.name}
      </SectionTitle>
      <Input className="mb-3" placeholder="Buscar por nombre o color…" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="mb-3 flex gap-2 overflow-x-auto">
        {([["all", "Todos"], ["resident", "En la colonia"], ["attention", "Necesitan atención"]] as const).map(([k, l]) => (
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
  });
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
      const row = {
        colony_id: colonyId,
        name: f.name.trim().slice(0, 80),
        status: f.status,
        gender: f.gender,
        sterilized: f.sterilized,
        color_pattern: f.color_pattern.trim().slice(0, 100) || null,
        notes: f.notes.trim().slice(0, 1000) || null,
        photo_url,
      };
      const { error } = cat
        ? await supabase.from("colony_cats").update(row).eq("id", cat.id)
        : await supabase.from("colony_cats").insert(row);
      if (error) throw error;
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
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Notas</span>
            <Textarea rows={3} maxLength={1000} value={f.notes} placeholder="Medicación, carácter, cuidados…" onChange={(e) => setF({ ...f, notes: e.target.value })} />
          </label>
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
