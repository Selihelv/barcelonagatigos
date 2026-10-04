import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, ChevronDown, Pill } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useProfileMap } from "@/lib/queries";
import { cn } from "@/lib/utils";

export function TreatmentsToday({ colonyId, today, userId, canDo }: { colonyId: string; today: string; userId: string; canDo: boolean }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const name = useProfileMap();
  const key = ["treatments_today", colonyId, today];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cat_treatments")
        .select("*, colony_cats(name, status), treatment_doses(id, date, given_by)")
        .eq("colony_id", colonyId)
        .lte("start_date", today)
        .gte("end_date", today);
      if (error) throw error;
      return data;
    },
  });
  const toggle = useMutation({
    mutationFn: async ({ id, doseId }: { id: string; doseId?: string | undefined }) => {
      const { error } = doseId
        ? await supabase.from("treatment_doses").delete().eq("id", doseId)
        : await supabase.from("treatment_doses").insert({ treatment_id: id, colony_id: colonyId, date: today, given_by: userId });
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
    onError: (e: Error) => toast.error(e.message),
  });
  const list = (q.data ?? []).filter((t) => t.colony_cats?.status !== "deceased");
  if (list.length === 0) return null;
  return (
    <div className="card-soft mt-6 p-4">
      <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen((v) => !v)}>
        <Pill className="size-6 text-primary" />
        <span className="flex-1 font-display text-lg font-semibold">Medicación de hoy ({list.filter((t) => !(t.treatment_doses ?? []).some((d) => d.date === today)).length} pendientes)</span>
        <ChevronDown className={cn("size-5 transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="mt-3 space-y-3">
        {list.map((t) => {
          const dose = (t.treatment_doses ?? []).find((d) => d.date === today);
          return (
            <button
              key={t.id}
              disabled={!canDo || toggle.isPending}
              onClick={() => toggle.mutate({ id: t.id, doseId: dose?.id })}
              className="card-soft flex w-full items-center gap-3 border-2 border-sun px-4 py-3 text-left disabled:cursor-default"
            >
              <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", dose ? "bg-mint text-mint-foreground" : "border-2 border-foreground/15")}>
                {dose ? <Check className="size-4" strokeWidth={3.5} /> : <Pill className="size-4 text-sun-foreground" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block font-semibold", dose && "text-foreground/40 line-through")}>Dar medicación a {t.colony_cats?.name}</span>
                <span className="block text-sm text-muted-foreground">
                  {t.description} · hasta el {new Date(t.end_date).toLocaleDateString("es-ES")}
                  {dose?.given_by && ` · ${name(dose.given_by)}`}
                </span>
              </span>
            </button>
          );
        })}
      </div>}
    </div>
  );
}
