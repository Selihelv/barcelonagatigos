import { createFileRoute } from "@tanstack/react-router";
import { Clock, MessageCircle, Phone } from "lucide-react";
import { AppShell, Empty, useShell } from "@/components/AppShell";
import { useColonyMembers } from "@/lib/queries";
import { WEEKDAYS, initials } from "@/lib/labels";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/equipo")({
  head: () => ({
    meta: [
      { title: "Equipo — Colonias" },
      { name: "description", content: "Las personas voluntarias que cuidan de la colonia." },
      { property: "og:title", content: "Equipo — Colonias" },
      { property: "og:description", content: "Las personas voluntarias que cuidan de la colonia." },
    ],
  }),
  component: () => (
    <AppShell eyebrow="Equipo">
      <Team />
    </AppShell>
  ),
});

const AVATAR = ["bg-mint/20 text-mint", "bg-primary/15 text-primary", "bg-sky/15 text-sky", "bg-sun/30 text-sun-foreground", "bg-coral/15 text-coral"];

function Team() {
  const { colony } = useShell();
  const members = useColonyMembers(colony.id);
  const list = (members.data ?? []).filter((p) => p.active && !p.deleted_at);
  return (
    <div className="space-y-3">
      <div className="card-soft shadow-chunky p-4">
        <p className="text-sm font-semibold text-muted-foreground">Voluntarios en {colony.name}</p>
        <p className="font-display text-3xl font-semibold">{list.length}</p>
        {colony.whatsapp_group && /^https:\/\//.test(colony.whatsapp_group) && (
          <a href={colony.whatsapp_group} target="_blank" rel="noreferrer"
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-mint font-display font-semibold text-mint-foreground">
            <MessageCircle className="size-5" /> Escribir al grupo de WhatsApp
          </a>
        )}
      </div>
      {list.length === 0 && !members.isLoading && <Empty>Todavía no hay nadie en esta colonia.</Empty>}
      {list.map((p, i) => (
        <div key={p.id} className={cn("card-soft flex gap-4 p-4", !p.active && "opacity-55")}>
          <div className={cn("grid size-14 shrink-0 place-items-center rounded-2xl font-display text-lg font-semibold", AVATAR[i % AVATAR.length])}>
            {initials(p.name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate font-display text-lg font-semibold">{p.name}</p>
              <span className={cn("shrink-0 rounded-md px-2 py-0.5 text-xs font-bold", p.active ? "bg-mint/15 text-mint" : "bg-secondary text-muted-foreground")}>
                {p.active ? "Activo" : "Inactivo"}
              </span>
            </div>
            {p.bio && <p className="text-sm text-muted-foreground">{p.bio}</p>}
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
              <span className="flex items-center gap-1"><Clock className="size-4 text-primary" />
                {p.shift_weekday != null ? `Turno: ${WEEKDAYS[p.shift_weekday]}` : "Sin día fijo"}
              </span>
              {p.phone ? (
                <a href={`tel:${p.phone}`} className="flex items-center gap-1 text-primary"><Phone className="size-4" />{p.phone}</a>
              ) : null}
              {p.phone && (
                <a href={`https://wa.me/${waNumber(p.phone)}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-mint"><MessageCircle className="size-4" />WhatsApp</a>
              )}
              {!p.phone && (
                <span className="flex items-center gap-1 text-muted-foreground"><Phone className="size-4" />Sin teléfono</span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** wa.me needs digits with country code; assume Spain (34) when a 9-digit local number is given. */
function waNumber(phone: string) {
  const d = phone.replace(/\D/g, "").replace(/^00/, "");
  return d.length === 9 ? `34${d}` : d;
}
