import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, Package, TriangleAlert } from "lucide-react";
import { inventoryQuery, isLow } from "@/lib/inventory";
import { cn } from "@/lib/utils";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { waMessages } from "@/lib/whatsapp";

export function InventoryCard({ colonyId, colonyName }: { colonyId: string; colonyName?: string }) {
  const q = useQuery(inventoryQuery(colonyId));
  const list = q.data ?? [];
  const low = list.filter(isLow);
  return (
    <div className="mt-6 space-y-2">
      <Link to="/suministros" className={cn("card-soft flex items-center gap-4 p-4", low.length > 0 && "border-2 border-tomato bg-tomato/10")}>
        <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
          <Package className="size-6" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold">Suministros de la colonia</p>
          <p className="flex items-center gap-1 text-sm font-semibold text-muted-foreground">
            {list.length === 0 ? "Sin artículos todavía" : `${list.length} ${list.length === 1 ? "artículo" : "artículos"}`}
            {low.length > 0 ? (
              <span className="flex items-center gap-1 text-tomato">· <TriangleAlert className="size-4" />{low.length} bajo mínimos</span>
            ) : list.length > 0 ? (
              <span className="flex items-center gap-1 text-mint">· <CircleCheck className="size-4" />Stock suficiente</span>
            ) : null}
          </p>
        </div>
        <span className="text-xl text-muted-foreground">›</span>
      </Link>
      {low.length > 0 && (
        <WhatsAppButton text={waMessages.lowStock(colonyName ?? "la colonia", low)}>📲 Avisar falta de suministros por WhatsApp</WhatsAppButton>
      )}
    </div>
  );
}
