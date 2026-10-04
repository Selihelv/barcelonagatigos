import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, ChevronDown, Pill, X } from "lucide-react";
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
        .select("*, colony_cats(name, status), treatment_doses(id, date, given_by, skipped)")
        .eq("colony_id", colonyId)
        .lte("start_date", today)
        .or(`end_date.is.null,end_date.gte.${today}`);
      if (error) throw error;
      return data;
    },
  });
  // state: "given" | "skipped" | null (pending)
  const set = useMutation({
    mutationFn: async ({ id, doseId, state }: { id: string; doseId?: string | undefined; state: "given" | "skipped" | null }) => {
      if (doseId) {
        const { error } = await supabase.from("treatment_doses").delete().eq("id", doseId);
        if (error) throw error;
      }
      if (state) {
        const { error } = await supabase.from("treatment_doses").insert({ treatment_id: id, colony_id: colonyId, date: today, given_by: userId, skipped: state === "skipped" });
        if (error) throw error;
      }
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
          const given = !!dose && !dose.skipped;
          const skipped = !!dose?.skipped;
          return (
            <div key={t.id} className={cn("card-soft flex w-full items-center gap-2 border-2 px-4 py-3", skipped ? "border-tomato" : "border-sun")}>
              <button
                disabled={!canDo || set.isPending}
                onClick={() => set.mutate({ id: t.id, doseId: dose?.id, state: given ? null : "given" })}
                className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
              >
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", given ? "bg-mint text-mint-foreground" : skipped ? "bg-tomato/15 text-tomato" : "border-2 border-foreground/15")}>
                  {given ? <Check className="size-4" strokeWidth={3.5} /> : skipped ? <X className="size-4" strokeWidth={3.5} /> : <Pill className="size-4 text-sun-foreground" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block font-semibold", given && "text-foreground/40 line-through", skipped && "text-tomato")}>Dar medicación a {t.colony_cats?.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {t.description} · {t.end_date ? `hasta el ${new Date(t.end_date).toLocaleDateString("es-ES")}` : "tratamiento continuo"}
                    {skipped && ` · No administrada · ${name(dose?.given_by ?? null)}`}
                    {given && dose?.given_by && ` · ${name(dose.given_by)}`}
                  </span>
                </span>
              </button>
              <button
                aria-label="No administrada"
                disabled={!canDo || set.isPending}
                onClick={() => set.mutate({ id: t.id, doseId: dose?.id, state: skipped ? null : "skipped" })}
                className={cn("grid size-8 shrink-0 place-items-center rounded-full", skipped ? "bg-tomato text-primary-foreground" : "bg-secondary text-muted-foreground")}
              >
                <X className="size-4" strokeWidth={3} />
              </button>
            </div>
          );
        })}
      </div>}
    </div>
  );
}
