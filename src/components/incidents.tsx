import { useEffect, useState } from "react";
import { useT, useLabels, useDateLocale, useLang, setLang } from "@/lib/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  signedPhotoUrl,
  useColonyMembers,
  useProfileMap,
  type Incident,
} from "@/lib/queries";
import {
  CATEGORY_LABEL,
  PRIORITY_LABEL,
  STATUS_LABEL,
  type Enums,
} from "@/lib/labels";
import { cn } from "@/lib/utils";
import { toastWithWhatsApp, waMessages } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const PRIO_STYLE: Record<Enums["incident_priority"], { border: string; badge: string }> = {
  urgent: { border: "border-tomato", badge: "bg-tomato text-primary-foreground" },
  important: { border: "border-sun", badge: "bg-sun text-sun-foreground" },
  normal: { border: "border-sky", badge: "bg-sky/15 text-sky" },
};
const STATUS_STYLE: Record<Enums["incident_status"], string> = {
  pending: "bg-tomato/10 text-tomato",
  in_review: "bg-sun/25 text-foreground/70",
  resolved: "bg-mint/15 text-mint",
};

export function PriorityBadge({ p }: { p: Enums["incident_priority"] }) {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-1 font-display text-[11px] font-semibold tracking-wider uppercase",
        PRIO_STYLE[p].badge,
      )}
    >
      {PRIORITY_LABEL[p]}
    </span>
  );
}

export function IncidentCard({ incident, onClick }: { incident: Incident; onClick: () => void }) {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const name = useProfileMap();
  return (
    <button
      onClick={onClick}
      className={cn(
        "card-soft block w-full border-l-4 p-4 text-left transition-transform active:translate-y-0.5",
        PRIO_STYLE[incident.priority].border,
      )}
    >
      <div className="mb-2 flex items-start justify-between gap-3">
        <p className="font-display text-lg leading-tight font-semibold">{incident.title}</p>
        <PriorityBadge p={incident.priority} />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <span className={cn("rounded-md px-2 py-0.5 font-semibold", STATUS_STYLE[incident.status])}>
          {STATUS_LABEL[incident.status]}
        </span>
        <span>
          {name(incident.reported_by) && <>{tr("Reportó", "Reported by")} {name(incident.reported_by)} · </>}{tr("Respons.", "Owner:")} {!incident.assigned_to && incident.priority === "urgent" ? tr("Equipo de Coordinación", "Coordination team") : name(incident.assigned_to)}
        </span>
      </div>
      {incident.priority === "urgent" && incident.status !== "resolved" && (
        <p className="mt-2 rounded-lg bg-tomato/10 px-2 py-1 text-sm font-semibold text-tomato">
          🚨 {tr("Urgente · Asignada a", "Urgent · Assigned to")} {incident.assigned_to ? name(incident.assigned_to) || tr("Coordinación", "Coordination") : tr("Equipo de Coordinación", "Coordination team")}
        </p>
      )}
    </button>
  );
}

export function ReportIncidentDialog({
  open,
  onOpenChange,
  colonyId,
  userId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  colonyId: string;
  userId: string;
}) {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const qc = useQueryClient();
  const nameOf = useProfileMap();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<Enums["incident_category"]>("sick_injured");
  const [priority, setPriority] = useState<Enums["incident_priority"]>("normal");
  const [file, setFile] = useState<File | null>(null);

  const m = useMutation({
    mutationFn: async () => {
      let photo_url: string | null = null;
      if (file) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
          throw new Error(tr("La foto debe ser JPG, PNG o WebP", "Photo must be JPG, PNG or WebP"));
        if (file.size > 10 * 1024 * 1024) throw new Error(tr("La foto es demasiado grande (máx. 10 MB)", "Photo is too large (max. 10 MB)"));
        const blob = await compressImage(file);
        const path = `${colonyId}/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage
          .from("incident-photos")
          .upload(path, blob, { contentType: "image/jpeg" });
        if (error) throw new Error(tr("No se pudo subir la foto. Revisa tu conexión e inténtalo de nuevo.", "Could not upload the photo. Check your connection and try again."));
        photo_url = path;
      }
      const { error } = await supabase.from("incidents").insert({
        colony_id: colonyId,
        title: title.trim(),
        description: description.trim() || null,
        category,
        priority,
        reported_by: userId,
        photo_url,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      if (priority === "urgent" || priority === "important") {
        const colonyName = (qc.getQueryData<{ id: string; name: string }[]>(["colonies"]) ?? []).find?.((c) => c.id === colonyId)?.name ?? "la colonia";
        toastWithWhatsApp(tr("Incidencia reportada. ¡Gracias!", "Incident reported. Thanks!"), waMessages.incident(colonyName, title.trim(), description.trim(), nameOf(userId)), tr("🚨 Compartir alerta", "🚨 Share alert"));
      } else toast.success(tr("Incidencia reportada. ¡Gracias!", "Incident reported. Thanks!"));
      qc.invalidateQueries({ queryKey: ["incidents", colonyId] });
      setTitle("");
      setDescription("");
      setFile(null);
      setPriority("normal");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto bg-background">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{tr("Reportar incidencia", "Report incident")}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) {
              toast.error(tr("Escribe un título", "Write a title"));
              return;
            }
            m.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label>{tr("¿Qué ha pasado?", "What happened?")}</Label>
            <Input
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={tr("Ej. Gato con herida en la pata", "E.g. Cat with an injured paw")}
              className="h-12 bg-card"
            />
          </div>
          <div className="space-y-1.5">
            <Label>{tr("Descripción", "Description")}</Label>
            <Textarea
              value={description}
              maxLength={2000}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={tr("Cuéntanos más detalles", "Tell us more")}
              className="bg-card"
            />
          </div>
          <div className="space-y-1.5">
            <Label>{tr("Categoría", "Category")}</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as any)}>
              <SelectTrigger className="h-12 bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(LB.CATEGORY_LABEL).map(([k, v]) => (
                  <SelectItem key={k} value={k}>
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Prioridad</Label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(PRIORITY_LABEL) as Enums["incident_priority"][]).map((p) => (
                <button
                  type="button"
                  key={p}
                  onClick={() => setPriority(p)}
                  className={cn(
                    "h-12 rounded-xl border-2 font-display font-semibold transition-colors",
                    priority === p ? cn(PRIO_STYLE[p].badge, "border-transparent") : "border-border bg-card",
                  )}
                >
                  {PRIORITY_LABEL[p]}
                </button>
              ))}
            </div>
          </div>
          <label className="flex h-14 cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-border bg-card px-4 text-sm font-semibold text-muted-foreground">
            <Camera className="size-5" />
            <span className="truncate">{file ? file.name : tr("Añadir foto (opcional)", "Add photo (optional)")}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <Button type="submit" variant="report" size="xl" disabled={m.isPending}>
            {m.isPending ? tr("Enviando…", "Sending…") : tr("Enviar incidencia", "Send incident")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function IncidentDetailDialog({
  incident,
  onClose,
  isAdmin,
}: {
  incident: Incident | null;
  onClose: () => void;
  isAdmin: boolean;
}) {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const qc = useQueryClient();
  const name = useProfileMap();
  const members = useColonyMembers(incident?.colony_id);
  const coords = useQuery({
    queryKey: ["coordinators"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_coordinators");
      if (error) throw error;
      return data ?? [];
    },
  });
  const assignees = [
    ...(coords.data ?? []).map((c) => ({ id: c.id, name: `${c.name} · ${tr("Coordinación", "Coordination")}` })),
    ...(members.data ?? []).filter((m) => !(coords.data ?? []).some((c) => c.id === m.id)).map((m) => ({ id: m.id, name: m.name })),
  ];
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    setPhoto(null);
    if (incident?.photo_url) signedPhotoUrl(incident.photo_url).then(setPhoto);
  }, [incident?.photo_url]);

  const update = useMutation({
    mutationFn: async (patch: Partial<Incident>) => {
      const { error } = await supabase.from("incidents").update(patch).eq("id", incident!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(tr("Incidencia actualizada", "Incident updated"));
      qc.invalidateQueries({ queryKey: ["incidents"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.from("incidents").delete().eq("id", incident!.id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error(tr("No tienes permiso para eliminar esta incidencia", "You are not allowed to delete this incident"));
      if (incident!.photo_url) await supabase.storage.from("incident-photos").remove([incident!.photo_url]);
    },
    onSuccess: () => {
      toast.success(tr("Incidencia eliminada", "Incident deleted"));
      qc.invalidateQueries({ queryKey: ["incidents"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!incident) return null;
  const setStatus = (s: Enums["incident_status"]) =>
    update.mutate({ status: s, resolved_at: s === "resolved" ? new Date().toISOString() : null });

  return (
    <Dialog open={!!incident} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto bg-background">
        <DialogHeader>
          <DialogTitle className="pr-6 font-display text-2xl leading-tight">
            {incident.title}
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          <PriorityBadge p={incident.priority} />
          <span className={cn("rounded-md px-2 py-0.5 text-sm font-semibold", STATUS_STYLE[incident.status])}>
            {STATUS_LABEL[incident.status]}
          </span>
          <span className="rounded-md bg-secondary px-2 py-0.5 text-sm font-semibold">
            {LB.CATEGORY_LABEL[incident.category]}
          </span>
        </div>
        {incident.description && <p className="whitespace-pre-wrap">{incident.description}</p>}
        {photo && <img src={photo} alt={tr("Foto de la incidencia", "Incident photo")} className="w-full rounded-2xl" />}
        <dl className="card-soft grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 p-4 text-sm">
          <dt className="text-muted-foreground">{tr("Reportada por", "Reported by")}</dt>
          <dd className="font-semibold">{name(incident.reported_by)}</dd>
          <dt className="text-muted-foreground">{tr("Fecha", "Date")}</dt>
          <dd className="font-semibold">
            {format(new Date(incident.created_at), "dd/MM/yyyy HH:mm", { locale: dl })}
          </dd>
          <dt className="text-muted-foreground">{tr("Responsable", "Owner")}</dt>
          <dd className="font-semibold">{!incident.assigned_to && incident.priority === "urgent" ? tr("Equipo de Coordinación", "Coordination team") : name(incident.assigned_to)}</dd>
          {incident.resolved_at && (
            <>
              <dt className="text-muted-foreground">{tr("Resuelta", "Resolved")}</dt>
              <dd className="font-semibold">
                {format(new Date(incident.resolved_at), "dd/MM/yyyy HH:mm")}
              </dd>
            </>
          )}
        </dl>

        {isAdmin && (
          <div className="space-y-3 border-t border-border pt-4">
            <p className="font-display text-lg font-semibold">{tr("Gestionar", "Manage")}</p>
            <div className="space-y-1.5">
              <Label>{tr("Responsable", "Owner")}</Label>
              <Select
                value={incident.assigned_to ?? "none"}
                onValueChange={(v) => update.mutate({ assigned_to: v === "none" ? null : v })}
              >
                <SelectTrigger className="h-11 bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{tr("Sin asignar", "Unassigned")}</SelectItem>
                  {assignees.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Prioridad</Label>
              <Select
                value={incident.priority}
                onValueChange={(v) => update.mutate({ priority: v as any })}
              >
                <SelectTrigger className="h-11 bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PRIORITY_LABEL).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(STATUS_LABEL) as Enums["incident_status"][]).map((s) => (
                <Button
                  key={s}
                  variant={incident.status === s ? (s === "resolved" ? "mint" : "default") : "outline"}
                  onClick={() => setStatus(s)}
                  disabled={update.isPending}
                >
                  {STATUS_LABEL[s]}
                </Button>
              ))}
            </div>
            <Button
              variant="outline"
              className="w-full border-destructive text-destructive"
              disabled={remove.isPending}
              onClick={() => {
                if (confirm(tr(`¿Eliminar la incidencia «${incident.title}»? No se puede deshacer.`, `Delete incident "${incident.title}"? This cannot be undone.`))) remove.mutate();
              }}
            >
              {tr("Eliminar incidencia", "Delete incident")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export async function compressImage(file: File, maxSide = 1600, quality = 0.8): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    return out ?? file;
  } catch {
    return file;
  }
}
