import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Item = Tables<"colony_inventory">;

export const CATEGORIES: Record<string, string> = {
  dry: "Comida seca",
  wet: "Comida húmeda",
  water: "Agua",
  litter: "Arena / Limpieza",
  meds: "Medicación",
  other: "Otros",
};

export const isLow = (i: Item) => Number(i.quantity) <= Number(i.min_quantity);

export function inventoryQuery(colonyId: string) {
  return {
    queryKey: ["inventory", colonyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("colony_inventory").select("*").eq("colony_id", colonyId).order("name");
      if (error) throw error;
      return data as Item[];
    },
  };
}

