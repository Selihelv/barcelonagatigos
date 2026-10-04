import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Camera, Trash2 } from "lucide-react";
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
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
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
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setCaption("");
  };

  const upload = useMutation({
    mutationFn: async () => {
      if (!file) return;
      const blob = await compressImage(file);
      const path = `${colonyId}/visits/${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await supabase.storage.from("incident-photos").upload(path, blob, { contentType: "image/jpeg" });
      if (upErr) throw new Error(tr("No se pudo subir la foto. Revisa tu conexión.", "Could not upload the photo. Check your connection."));
      const { error } = await supabase.from("colony_photos").insert({
        colony_id: colonyId,
        created_by: userId,
        photo_url: path,
        caption: caption.trim().slice(0, 200) || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      reset();
      toast.success(tr("Foto añadida", "Photo added"));
      qc.invalidateQueries({ queryKey: key });
    },
    onError: (e: Error) => toast.error(e.message),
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

  const pick = (f: File | undefined) => {
    if (!f) return undefined;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) return toast.error(tr("La foto debe ser JPG, PNG o WebP", "Photo must be JPG, PNG or WebP"));
    if (f.size > 10 * 1024 * 1024) return toast.error(tr("La foto es demasiado grande (máx. 10 MB)", "Photo is too large (max. 10 MB)"));
    setFile(f);
    setPreview(URL.createObjectURL(f));
    return undefined;
  };

  const list = photos.data ?? [];

  return (
    <div className="card-soft mt-6 p-4">
      <div className="flex items-center gap-3">
        <span className="flex-1 font-display text-lg font-semibold">{tr("Fotos de la visita", "Visit photos")}</span>
        <Button size="sm" onClick={() => input.current?.click()}>
          <Camera className="size-4" /> {tr("Añadir foto", "Add photo")}
        </Button>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0]);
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

      <Dialog open={!!file} onOpenChange={(o) => !o && !upload.isPending && reset()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tr("Nueva foto", "New photo")}</DialogTitle>
          </DialogHeader>
          {preview && <img src={preview} alt="" className="max-h-72 w-full rounded-2xl object-contain" />}
          <Input
            value={caption}
            maxLength={200}
            onChange={(e) => setCaption(e.target.value)}
            placeholder={tr("¿Quieres añadir una nota? (opcional)", "Add a note? (optional)")}
          />
          <Button onClick={() => upload.mutate()} disabled={upload.isPending}>
            {upload.isPending ? tr("Subiendo…", "Uploading…") : tr("Guardar foto", "Save photo")}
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
