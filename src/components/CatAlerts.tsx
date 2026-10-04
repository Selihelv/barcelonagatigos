import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const LABEL: Record<string, string> = { treatment: "En tratamiento", missing: "Desaparecido" };

export function CatAlerts({ colonyId }: { colonyId: string }) {
  const q = useQuery({
    queryKey: ["cats", colonyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("colony_cats").select("*").eq("colony_id", colonyId).order("name");
      if (error) throw error;
      return data;
    },
  });
  const today = new Date().toLocaleDateString("en-CA");
  const tr = useQuery({
    queryKey: ["active_treatments", colonyId, today],
    queryFn: async () => {
      const { data, error } = await supabase.from("cat_treatments").select("cat_id")
        .eq("colony_id", colonyId).lte("start_date", today).or(`end_date.is.null,end_date.gte.${today}`);
      if (error) throw error;
      return new Set(data.map((t) => t.cat_id));
    },
  });
  const active = tr.data ?? new Set<string>();
  const att = (q.data ?? []).filter((c) => c.status === "missing" || (c.status === "treatment" && active.has(c.id)));
  if (att.length === 0) return null;
  return (
    <Link to="/gatos" className="card-soft mb-3 block border-2 border-sun bg-sun/15 p-4">
      <p className="flex items-center gap-2 font-display text-lg font-semibold">
        <TriangleAlert className="size-5 text-tomato" />
        {att.length} {att.length === 1 ? "gato requiere" : "gatos requieren"} atención
      </p>
      <p className="mt-1 text-sm font-semibold">
        {att.map((c) => `${c.name} (${LABEL[c.status]})`).join(" · ")}
      </p>
    </Link>
  );
}
