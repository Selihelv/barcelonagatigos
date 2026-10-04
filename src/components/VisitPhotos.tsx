import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Camera, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { compressImage } from "@/components/incidents";
import { useProfileMap } from "@/lib/queries";
import { useDateLocale, useT } from "@/lib/i18n";

type Photo = { id: string; photo_url: string; caption: string | null; created_by: string | null; created_at: string; url: string | null };

export function VisitPhotos({ colonyId, userId, isManager }: { colonyId: string; userId: string; isManager: boolean }) {
  const tr = useT();
  const locale = useDateLocale();
  const name = useProfileMap();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<{ id: string; file: File; preview: string; caption: string }[]>([]);
  const [progress, setProgress] = useState(0);
  const [open, setOpen] = useState<Photo | null>(null);
  const key = ["visit-photos", colonyId];

  const photos = useQuery({
    queryKey: key,
    queryFn: async (): Promise<Photo[]> => {
      const since = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
      const { data, error } = await supabase
        .from("colony_photos")
        .select("*")
        .eq("colony_id", colonyId)
        .gt("created_at", since)
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (!data.length) return [];
      const { data: urls } = await supabase.storage.from("incident-photos").createSignedUrls(data.map((p) => p.photo_url), 3600);
      return data.map((p, i) => ({ ...p, url: urls?.[i]?.signedUrl ?? null }));
    },
  });

  const reset = () => {
    items.forEach((i) => URL.revokeObjectURL(i.preview));
    setItems([]);
    setProgress(0);
  };

  const upload = useMutation({
    mutationFn: async () => {
      let done = 0;
      for (const it of items) {
        const blob = await compressImage(it.file);
        const path = `${colonyId}/visits/${crypto.randomUUID()}.jpg`;
        const { error: upErr } = await supabase.storage.from("incident-photos").upload(path, blob, { contentType: "image/jpeg" });
        if (upErr) throw new Error(tr("No se pudo subir la foto. Revisa tu conexión.", "Could not upload the photo. Check your connection."));
        const { error } = await supabase.from("colony_photos").insert({
          colony_id: colonyId,
          created_by: userId,
          photo_url: path,
          caption: it.caption.trim().slice(0, 200) || null,
        });
        if (error) throw error;
        done++;
        setProgress(done);
        setItems((prev) => prev.filter((p) => p.id !== it.id));
        URL.revokeObjectURL(it.preview);
      }
      return done;
    },
    onSuccess: (n) => {
      reset();
      toast.success(n === 1 ? tr("Foto añadida", "Photo added") : tr(`${n} fotos añadidas`, `${n} photos added`));
      qc.invalidateQueries({ queryKey: key });
    },
    onError: (e: Error) => {
      toast.error(e.message);
      qc.invalidateQueries({ queryKey: key });
    },
  });

  const remove = useMutation({
    mutationFn: async (p: Photo) => {
      const { error } = await supabase.from("colony_photos").delete().eq("id", p.id);
      if (error) throw error;
      await supabase.storage.from("incident-photos").remove([p.photo_url]);
    },
    onSuccess: () => {
      setOpen(null);
      qc.invalidateQueries({ queryKey: key });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const MAX = 10;
  const pick = (files: FileList | null) => {
    if (!files?.length) return;
    const ok: File[] = [];
    for (const f of Array.from(files)) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) { toast.error(tr("La foto debe ser JPG, PNG o WebP", "Photo must be JPG, PNG or WebP")); continue; }
      if (f.size > 10 * 1024 * 1024) { toast.error(tr("La foto es demasiado grande (máx. 10 MB)", "Photo is too large (max. 10 MB)")); continue; }
      ok.push(f);
    }
    if (ok.length > MAX) toast.error(tr(`Máximo ${MAX} fotos a la vez`, `Maximum ${MAX} photos at once`));
    setProgress(0);
    setItems(ok.slice(0, MAX).map((file) => ({ id: crypto.randomUUID(), file, preview: URL.createObjectURL(file), caption: "" })));
  };
  const total = items.length + progress;

  const list = photos.data ?? [];

  return (
    <div className="card-soft mt-6 p-4">
      <div className="flex items-center gap-3">
        <span className="flex-1 font-display text-lg font-semibold">{tr("Fotos de la visita", "Visit photos")}</span>
        <Button size="sm" onClick={() => input.current?.click()}>
          <Camera className="size-4" /> {tr("Añadir fotos", "Add photos")}
        </Button>
        <input
          ref={input}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            pick(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      <p className="mt-1 text-xs font-semibold text-muted-foreground">{tr("Últimas 48 horas", "Last 48 hours")}</p>

      {list.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {tr("Comparte cómo han quedado los comederos o fotos de los gatos comiendo.", "Share how the feeding spots look or photos of the cats eating.")}
        </p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {list.map((p) => (
            <button key={p.id} type="button" className="text-left" onClick={() => setOpen(p)}>
              <div className="aspect-square overflow-hidden rounded-2xl bg-muted">
                {p.url && <img src={p.url} alt={p.caption ?? ""} loading="lazy" className="size-full object-cover" />}
              </div>
              <p className="mt-1 text-xs font-semibold text-muted-foreground">
                {formatDistanceToNow(new Date(p.created_at), { addSuffix: true, locale })} · {name(p.created_by)}
              </p>
              {p.caption && <p className="line-clamp-2 text-sm">{p.caption}</p>}
            </button>
          ))}
        </div>
      )}

      <Dialog open={items.length > 0} onOpenChange={(o) => !o && !upload.isPending && reset()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{items.length === 1 && progress === 0 ? tr("Nueva foto", "New photo") : tr("Nuevas fotos", "New photos")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {items.map((it) => (
              <div key={it.id} className="flex gap-3 rounded-2xl bg-muted/50 p-2">
                <img src={it.preview} alt="" className="size-20 shrink-0 rounded-xl object-cover" />
                <div className="flex flex-1 flex-col gap-2">
                  <Input
                    value={it.caption}
                    maxLength={200}
                    disabled={upload.isPending}
                    onChange={(e) => setItems((prev) => prev.map((p) => (p.id === it.id ? { ...p, caption: e.target.value } : p)))}
                    placeholder={tr("Nota para esta foto (opcional)", "Note for this photo (optional)")}
                  />
                </div>
                <button
                  type="button"
                  aria-label={tr("Quitar foto", "Remove photo")}
                  disabled={upload.isPending}
                  className="self-start rounded-full p-1 text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    URL.revokeObjectURL(it.preview);
                    setItems((prev) => prev.filter((p) => p.id !== it.id));
                  }}
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <Button onClick={() => upload.mutate()} disabled={upload.isPending || !items.length}>
            {upload.isPending
              ? tr(`Subiendo ${progress + 1} de ${total}…`, `Uploading ${progress + 1} of ${total}…`)
              : items.length === 1
                ? tr("Guardar foto", "Save photo")
                : tr(`Guardar ${items.length} fotos`, `Save ${items.length} photos`)}
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent>
          {open?.url && <img src={open.url} alt={open.caption ?? ""} className="max-h-[70vh] w-full rounded-2xl object-contain" />}
          {open && (
            <div>
              <p className="text-sm font-semibold text-muted-foreground">
                {formatDistanceToNow(new Date(open.created_at), { addSuffix: true, locale })} · {name(open.created_by)}
              </p>
              {open.caption && <p className="mt-1">{open.caption}</p>}
              {(open.created_by === userId || isManager) && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  disabled={remove.isPending}
                  onClick={() => confirm(tr("¿Borrar esta foto?", "Delete this photo?")) && remove.mutate(open)}
                >
                  <Trash2 className="size-4" /> {tr("Borrar", "Delete")}
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
