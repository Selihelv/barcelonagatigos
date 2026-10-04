import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Minus, Pencil, Plus, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, Empty, useShell } from "@/components/AppShell";
import { useProfileMap } from "@/lib/queries";
import { CATEGORIES, inventoryQuery, isLow, type Item } from "@/lib/inventory";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { waMessages } from "@/lib/whatsapp";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/suministros")({
  head: () => ({
    meta: [
      { title: "Suministros — Colonias" },
      { name: "description", content: "Inventario de comida, agua y material de la colonia." },
      { property: "og:title", content: "Suministros — Colonias" },
      { property: "og:description", content: "Inventario de comida, agua y material de la colonia." },
    ],
  }),
  component: () => (
    <AppShell eyebrow="Suministros">
      <Inventory />
    </AppShell>
  ),
});

function Inventory() {
  const { colony, isManager, userId } = useShell();
  const qc = useQueryClient();
  const name = useProfileMap();
  const items = useQuery(inventoryQuery(colony.id));
  const onShift = useQuery({
    queryKey: ["on_shift", colony.id],
    queryFn: async () => (await supabase.rpc("is_on_shift_today", { _colony_id: colony.id })).data ?? false,
  });
  const canAdjust = isManager || !!onShift.data;
  const [edit, setEdit] = useState<Item | "new" | null>(null);

  const adjust = useMutation({
    mutationFn: async ({ id, delta }: { id: string; delta: number }) => {
      const { error } = await supabase.rpc("adjust_inventory_quantity", { _item_id: id, _delta: delta });
      if (error) throw error;
    },
    onMutate: ({ id, delta }) => {
      qc.setQueryData(["inventory", colony.id], (old: Item[] | undefined) =>
        (old ?? []).map((i) => (i.id === id ? { ...i, quantity: Math.max(0, Number(i.quantity) + delta) } : i)),
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["inventory", colony.id] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const order = useMutation({
    mutationFn: async ({ id, on }: { id: string; on: boolean }) => {
      const { error } = await supabase.from("colony_inventory").update({
        restock_ordered: on,
        restock_ordered_by: on ? userId : null,
        restock_ordered_at: on ? new Date().toISOString() : null,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => toast.success(v.on ? "Marcado como pedido" : "Pedido desmarcado"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["inventory", colony.id] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const list = items.data ?? [];
  const low = list.filter(isLow);
  const pendingLow = low.filter((i) => !i.restock_ordered);

  return (
    <div className="space-y-3">
      <div className="card-soft shadow-chunky p-4">
        <p className="text-sm font-semibold text-muted-foreground">Inventario de {colony.name}</p>
        <p className="font-display text-2xl font-semibold">
          {list.length} {list.length === 1 ? "artículo" : "artículos"}
          {low.length > 0 && <span className="ml-2 text-base text-tomato">· {low.length} bajo mínimos</span>}
        </p>
        {!canAdjust && <p className="mt-1 text-sm text-muted-foreground">Solo la persona de turno hoy puede cambiar las cantidades.</p>}
        {pendingLow.length > 0 && (
          <div className="mt-3">
            <WhatsAppButton text={waMessages.lowStock(colony.name, pendingLow)}>📲 Avisar falta de suministros por WhatsApp</WhatsAppButton>
          </div>
        )}
        {isManager && (
          <Button className="mt-3 w-full" onClick={() => setEdit("new")}><Plus /> Añadir suministro</Button>
        )}
      </div>

      {list.length === 0 && !items.isLoading && <Empty>Aún no hay suministros en esta colonia.</Empty>}

      {[...low, ...list.filter((i) => !isLow(i))].map((i) => {
        const q = Number(i.quantity);
        const lowNow = isLow(i);
        return (
          <div key={i.id} className={cn("card-soft p-4", lowNow && "border-2 border-tomato bg-tomato/10")}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-display text-lg font-semibold">{i.name}</p>
                <p className="text-xs font-semibold text-muted-foreground">
                  {CATEGORIES[i.category] ?? "Otros"} · mínimo {Number(i.min_quantity)} {i.unit}
                </p>
              </div>
              {isManager && (
                <button aria-label="Editar" onClick={() => setEdit(i)} className="rounded-full p-2 text-muted-foreground">
                  <Pencil className="size-4" />
                </button>
              )}
            </div>
            {lowNow && !i.restock_ordered && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1 text-sm font-bold text-tomato">
                  <TriangleAlert className="size-4" /> Bajo mínimos — pedir reposición
                </p>
                {isManager && (
                  <Button size="sm" variant="outline" disabled={order.isPending} onClick={() => order.mutate({ id: i.id, on: true })}>
                    📦 Marcar como pedido
                  </Button>
                )}
              </div>
            )}
            {lowNow && i.restock_ordered && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-sky">
                  📦 En camino{i.restock_ordered_by && name(i.restock_ordered_by) ? ` · pedido por ${name(i.restock_ordered_by)}` : ""}
                </p>
                {isManager && (
                  <button className="text-xs font-semibold text-muted-foreground underline" onClick={() => order.mutate({ id: i.id, on: false })}>
                    Deshacer
                  </button>
                )}
              </div>
            )}
            <div className="mt-3 flex items-center justify-between gap-3">
              <Button size="icon" variant="outline" className="size-12 rounded-2xl" disabled={!canAdjust || q <= 0}
                aria-label="Quitar uno" onClick={() => adjust.mutate({ id: i.id, quantity: Math.max(0, q - 1) })}>
                <Minus />
              </Button>
              <p className="text-center font-display text-3xl font-semibold">
                {q} <span className="text-base text-muted-foreground">{i.unit}</span>
              </p>
              <Button size="icon" className="size-12 rounded-2xl" disabled={!canAdjust}
                aria-label="Añadir uno" onClick={() => adjust.mutate({ id: i.id, quantity: q + 1 })}>
                <Plus />
              </Button>
            </div>
            {i.updated_by && (
              <p className="mt-2 text-xs text-muted-foreground">
                Actualizado{name(i.updated_by) ? ` por ${name(i.updated_by)}` : ""} el {new Date(i.updated_at).toLocaleDateString("es-ES")}
              </p>
            )}
          </div>
        );
      })}

      {edit && <ItemDialog item={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function ItemDialog({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const { colony, userId } = useShell();
  const qc = useQueryClient();
  const [f, setF] = useState({
    name: item?.name ?? "",
    category: item?.category ?? "dry",
    unit: item?.unit ?? "unidades",
    quantity: String(item?.quantity ?? 0),
    min_quantity: String(item?.min_quantity ?? 1),
  });
  const done = () => { qc.invalidateQueries({ queryKey: ["inventory", colony.id] }); onClose(); };

  const save = useMutation({
    mutationFn: async () => {
      const row = {
        name: f.name.trim().slice(0, 100),
        category: f.category,
        unit: f.unit.trim().slice(0, 30) || "unidades",
        quantity: Math.max(0, Number(f.quantity) || 0),
        min_quantity: Math.max(0, Number(f.min_quantity) || 0),
        updated_by: userId,
      };
      if (!row.name) throw new Error("Pon un nombre");
      const { error } = item
        ? await supabase.from("colony_inventory").update(row).eq("id", item.id)
        : await supabase.from("colony_inventory").insert({ ...row, colony_id: colony.id });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Guardado"); done(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("colony_inventory").delete().eq("id", item!.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Suministro eliminado"); done(); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{item ? "Editar suministro" : "Nuevo suministro"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label htmlFor="inv-name">Nombre</Label>
            <Input id="inv-name" value={f.name} maxLength={100} placeholder="Pienso esterilizados 10 kg" onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div><Label>Categoría</Label>
            <Select value={f.category} onValueChange={(v) => setF({ ...f, category: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(CATEGORIES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select></div>
          <div className="grid grid-cols-3 gap-2">
            <div><Label htmlFor="inv-q">Cantidad</Label>
              <Input id="inv-q" type="number" min={0} value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} /></div>
            <div><Label htmlFor="inv-u">Unidad</Label>
              <Input id="inv-u" value={f.unit} maxLength={30} placeholder="sacos" onChange={(e) => setF({ ...f, unit: e.target.value })} /></div>
            <div><Label htmlFor="inv-m">Mínimo</Label>
              <Input id="inv-m" type="number" min={0} value={f.min_quantity} onChange={(e) => setF({ ...f, min_quantity: e.target.value })} /></div>
          </div>
          <p className="text-xs text-muted-foreground">Se avisará cuando queden {f.min_quantity || 0} {f.unit} o menos.</p>
        </div>
        <DialogFooter className="gap-2">
          {item && <Button variant="outline" onClick={() => confirm("¿Eliminar este suministro?") && del.mutate()}>Eliminar</Button>}
          <Button onClick={() => save.mutate()} disabled={save.isPending}>Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
