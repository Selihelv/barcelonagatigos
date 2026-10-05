import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Camera, Cat, Pencil, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useT, useDateLocale } from "@/lib/i18n";
import { useProfileMap } from "@/lib/queries";
import { compressImage } from "@/components/incidents";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type CatRow = Tables<"colony_cats">;

export const isSalem = (name: string) => name.trim().toLowerCase().startsWith("salem");

function useSigned(path: string | null) {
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

export function CatDetail({
  cat, colonyName, userId, isManager, statusLabel, statusTone, genderLabel, fmt, onEdit, onClose,
}: {
  cat: CatRow; colonyName: string; userId: string; isManager: boolean;
  statusLabel: string; statusTone: string; genderLabel: string;
  fmt: (d: string | null) => string | null; onEdit: () => void; onClose: () => void;
}) {
  const tr = useT();
  const url = useSigned(cat.photo_url);
  const tq = useQuery({
    queryKey: ["cat_treatments", cat.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("cat_treatments").select("*").eq("cat_id", cat.id).order("start_date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const today = new Date().toISOString().slice(0, 10);
  const Row = ({ k, v }: { k: string; v: string | null | undefined }) =>
    v ? <div className="flex justify-between gap-3 text-sm"><span className="text-muted-foreground">{k}</span><span className="text-right font-semibold">{v}</span></div> : null;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-background">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{cat.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid aspect-[4/3] place-items-center overflow-hidden rounded-xl bg-secondary">
            {url ? <img src={url} alt={cat.name} className="size-full object-cover" /> : <Cat className="size-14 text-muted-foreground" />}
          </div>
          <div className="flex flex-wrap gap-1">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusTone}`}>{statusLabel}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${cat.sterilized ? "bg-mint/20 text-mint" : "bg-tomato/15 text-tomato"}`}>
              {cat.sterilized ? tr("Esterilizado", "Neutered") : tr("Sin esterilizar", "Not neutered")}
            </span>
          </div>
          <div className="card-soft space-y-1.5 p-3">
            <Row k={tr("Sexo", "Sex")} v={genderLabel} />
            <Row k={tr("Color / pelaje", "Colour / coat")} v={cat.color_pattern} />
            <Row k={tr("Oreja marcada", "Ear-tipped ear")} v={cat.ear_mark && cat.ear_mark !== "none" ? tr(({ left: "Izquierda", right: "Derecha", both: "Ambas" } as Record<string, string>)[cat.ear_mark] ?? "", ({ left: "Left", right: "Right", both: "Both" } as Record<string, string>)[cat.ear_mark] ?? "") : null} />
            {cat.status === "deceased" && <>
              <Row k={tr("Fallecimiento", "Died")} v={fmt(cat.death_date)} />
              <Row k={tr("Causa", "Cause")} v={cat.death_cause} />
            </>}
          </div>
          {cat.cer_enabled && (
            <div className="card-soft space-y-1.5 p-3">
              <p className="text-sm font-bold">{tr("Campaña CER", "TNR campaign")}</p>
              <Row k={tr("Captura", "Trapped")} v={fmt(cat.capture_date)} />
              <Row k={tr("Esterilización", "Neutered")} v={fmt(cat.sterilized_date)} />
              <Row k={tr("Suelta", "Released")} v={fmt(cat.release_date)} />
              <Row k={tr("Clínica", "Clinic")} v={cat.clinic} />
            </div>
          )}
          {cat.notes && (
            <div className="card-soft p-3">
              <p className="mb-1 text-sm font-bold">{tr("Notas", "Notes")}</p>
              <p className="whitespace-pre-wrap text-sm">{cat.notes}</p>
            </div>
          )}
          {(tq.data ?? []).length > 0 && (
            <div className="card-soft space-y-1 p-3">
              <p className="text-sm font-bold">💊 {tr("Tratamientos", "Treatments")}</p>
              {tq.data!.map((t) => {
                const active = t.start_date <= today && (!t.end_date || t.end_date >= today);
                return (
                  <p key={t.id} className="text-sm">
                    <b>{t.description}</b> · {fmt(t.start_date)} → {fmt(t.end_date) ?? tr("continuo", "ongoing")}
                    {active && <span className="ml-1 rounded-full bg-sun/30 px-2 text-xs font-bold">{tr("activo", "active")}</span>}
                  </p>
                );
              })}
            </div>
          )}
          <CatNotes cat={cat} userId={userId} isManager={isManager} />
          {isManager && (
            <Button variant="outline" className="w-full" onClick={onEdit}><Pencil className="size-4" /> {tr("Editar ficha", "Edit profile")}</Button>
          )}
          <Button variant="secondary" className="w-full" onClick={onClose}>← {tr("Volver a la lista", "Back to the list")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CatNotes({ cat, userId, isManager }: { cat: CatRow; userId: string; isManager: boolean }) {
  const tr = useT();
  const dl = useDateLocale();
  const name = useProfileMap();
  const qc = useQueryClient();
  const key = ["cat_notes", cat.id];
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!file) return setPreview(null);
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const q = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("cat_notes").select("*").eq("cat_id", cat.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const text = body.trim().slice(0, 1000);
      if (!text && !file) throw new Error(tr("Escribe una nota o añade una foto", "Write a note or add a photo"));
      let photo_url: string | null = null;
      if (file) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error(tr("Formato no válido (JPG, PNG o WebP)", "Invalid format (JPG, PNG or WebP)"));
        if (file.size > 10 * 1024 * 1024) throw new Error(tr("La foto pesa más de 10 MB", "Photo is over 10 MB"));
        const blob = await compressImage(file);
        const path = `${cat.colony_id}/cat-notes/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage.from("incident-photos").upload(path, blob, { contentType: "image/jpeg" });
        if (error) throw error;
        photo_url = path;
      }
      const { error } = await supabase.from("cat_notes").insert({ cat_id: cat.id, colony_id: cat.colony_id, created_by: userId, body: text || null, photo_url });
      if (error) throw error;
    },
    onSuccess: () => { setBody(""); setFile(null); qc.invalidateQueries({ queryKey: key }); toast.success(tr("Nota añadida", "Note added")); },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (n: { id: string; photo_url: string | null }) => {
      const { error } = await supabase.from("cat_notes").delete().eq("id", n.id);
      if (error) throw error;
      if (n.photo_url) await supabase.storage.from("incident-photos").remove([n.photo_url]);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-2 rounded-xl border-2 border-sky p-3">
      <p className="text-sm font-bold">📝 {tr("Notas del equipo", "Team notes")}</p>
      <Textarea rows={2} maxLength={1000} value={body} placeholder={tr("Hoy ha venido a comer y se le ve activo…", "Came to eat today and looks lively…")} onChange={(e) => setBody(e.target.value)} />
      {preview && (
        <div className="relative">
          <img src={preview} alt="" className="aspect-[4/3] w-full rounded-xl object-cover" />
          <button aria-label={tr("Quitar foto", "Remove photo")} onClick={() => setFile(null)} className="absolute top-2 right-2 rounded-full bg-background p-1"><X className="size-4" /></button>
        </div>
      )}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}><Camera className="size-4" /> {tr("Foto", "Photo")}</Button>
        <Button size="sm" className="flex-1" disabled={add.isPending} onClick={() => add.mutate()}>
          {add.isPending ? tr("Guardando…", "Saving…") : tr("Añadir nota", "Add note")}
        </Button>
      </div>
      {(q.data ?? []).length === 0 && !q.isLoading && <p className="text-xs text-muted-foreground">{tr("Todavía no hay notas.", "No notes yet.")}</p>}
      <div className="space-y-2">
        {(q.data ?? []).map((n) => (
          <div key={n.id} className="rounded-xl bg-secondary p-2.5">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: dl })} · {name(n.created_by)}
              </p>
              {(n.created_by === userId || isManager) && (
                <button aria-label={tr("Borrar nota", "Delete note")} className="p-0.5 text-muted-foreground"
                  onClick={() => confirm(tr("¿Borrar esta nota?", "Delete this note?")) && del.mutate(n)}>
                  <Trash2 className="size-4" />
                </button>
              )}
            </div>
            {n.body && <p className="mt-1 whitespace-pre-wrap text-sm">{n.body}</p>}
            {n.photo_url && <NotePhoto path={n.photo_url} onOpen={setZoom} />}
          </div>
        ))}
      </div>
      {zoom && (
        <Dialog open onOpenChange={(o) => !o && setZoom(null)}>
          <DialogContent className="bg-background p-2">
            <DialogTitle className="sr-only">{tr("Foto", "Photo")}</DialogTitle>
            <img src={zoom} alt="" className="w-full rounded-lg" />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function NotePhoto({ path, onOpen }: { path: string; onOpen: (u: string) => void }) {
  const url = useSigned(path);
  if (!url) return <div className="mt-2 aspect-[4/3] w-full animate-pulse rounded-lg bg-muted" />;
  return <button className="mt-2 block w-full" onClick={() => onOpen(url)}><img src={url} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" /></button>;
}
