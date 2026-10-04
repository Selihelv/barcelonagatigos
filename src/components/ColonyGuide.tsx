import { useState } from "react";
import { useT, useLabels, useDateLocale, useLang, setLang } from "@/lib/i18n";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookOpen, ChevronDown, Pencil } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export function ColonyGuide({ colonyId, guide, canEdit }: { colonyId: string; guide: string | null; canEdit: boolean }) {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(guide ?? "");
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("colonies").update({ guide: text.trim().slice(0, 3000) || null }).eq("id", colonyId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(tr("Guía guardada", "Guide saved"));
      setEditing(false);
      qc.invalidateQueries({ queryKey: ["colonies"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!guide && !canEdit) return null;
  return (
    <div className="card-soft mt-6 p-4">
      <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen((v) => !v)}>
        <BookOpen className="size-6 text-primary" />
        <span className="flex-1 font-display text-lg font-semibold">{tr("Guía rápida de la colonia", "Quick colony guide")}</span>
        <ChevronDown className={cn("size-5 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-3">
          {editing ? (
            <>
              <Textarea rows={8} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)}
                placeholder={tr("Llaves y candados: …\nDónde se guarda el pienso y el agua: …\nClínica de urgencia: nombre, dirección, teléfono", "Keys and locks: …\nWhere food and water are stored: …\nEmergency vet: name, address, phone")} />
              <div className="mt-2 flex gap-2">
                <Button size="sm" disabled={save.isPending} onClick={() => save.mutate()}>{tr("Guardar", "Save")}</Button>
                <Button size="sm" variant="outline" onClick={() => { setText(guide ?? ""); setEditing(false); }}>{tr("Cancelar", "Cancel")}</Button>
              </div>
            </>
          ) : (
            <>
              <p className="whitespace-pre-wrap text-sm">{guide || tr("Aún no hay guía. Añade llaves, almacén y clínica de urgencia.", "No guide yet. Add keys, storage and emergency vet.")}</p>
              {canEdit && (
                <Button size="sm" variant="outline" className="mt-2" onClick={() => setEditing(true)}><Pencil className="size-4" /> {tr("Editar guía", "Edit guide")}</Button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
