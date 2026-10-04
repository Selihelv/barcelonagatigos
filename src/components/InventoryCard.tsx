import { Link } from "@tanstack/react-router";
import { useT, useLabels, useDateLocale, useLang, setLang } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, Package, TriangleAlert } from "lucide-react";
import { inventoryQuery, isLow } from "@/lib/inventory";
import { cn } from "@/lib/utils";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { waMessages } from "@/lib/whatsapp";

export function InventoryCard({ colonyId, colonyName }: { colonyId: string; colonyName?: string }) {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const q = useQuery(inventoryQuery(colonyId));
  const list = q.data ?? [];
  const low = list.filter(isLow);
  const pending = low.filter((i) => !i.restock_ordered);
  const ordered = low.length - pending.length;
  return (
    <div className="mt-6 space-y-2">
      <Link to="/suministros" className={cn("card-soft flex items-center gap-4 p-4", pending.length > 0 && "border-2 border-tomato bg-tomato/10")}>
        <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
          <Package className="size-6" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold">{tr("Suministros de la colonia", "Colony supplies")}</p>
          <p className="flex flex-wrap items-center gap-1 text-sm font-semibold text-muted-foreground">
            {list.length === 0 ? tr("Sin artículos todavía", "No items yet") : `${list.length} ${list.length === 1 ? tr("artículo", "item") : tr("artículos", "items")}`}
            {pending.length > 0 && (
              <span className="flex items-center gap-1 text-tomato">· <TriangleAlert className="size-4" />{pending.length} {tr("bajo mínimos", "below minimum")}</span>
            )}
            {ordered > 0 && <span className="text-sky">· 📦 {ordered} {tr("en camino", "on the way")}</span>}
            {low.length === 0 && list.length > 0 && (
              <span className="flex items-center gap-1 text-mint">· <CircleCheck className="size-4" />{tr("Stock suficiente", "Stock OK")}</span>
            )}
          </p>
        </div>
        <span className="text-xl text-muted-foreground">›</span>
      </Link>
      {pending.length > 0 && (
        <WhatsAppButton text={waMessages.lowStock(colonyName ?? "la colonia", pending)}>📲 {tr("Avisar falta de suministros por WhatsApp", "Report low supplies on WhatsApp")}</WhatsAppButton>
      )}
    </div>
  );
}
