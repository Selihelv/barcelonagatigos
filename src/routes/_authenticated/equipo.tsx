import { createFileRoute } from "@tanstack/react-router";
import { useT, useLabels, useDateLocale, useLang, setLang } from "@/lib/i18n";
import { Clock, MessageCircle, Phone } from "lucide-react";
import { AppShell, Empty, useShell } from "@/components/AppShell";
import { useColonyMembers } from "@/lib/queries";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { initials } from "@/lib/labels";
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
    <AppShell>
      <Team />
    </AppShell>
  ),
});

const AVATAR = ["bg-mint/20 text-mint", "bg-primary/15 text-primary", "bg-sky/15 text-sky", "bg-sun/30 text-sun-foreground", "bg-coral/15 text-coral"];

function Team() {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const { colony } = useShell();
  const members = useColonyMembers(colony.id);
  const coords = useQuery({
    queryKey: ["coordinators"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_coordinators");
      if (error) throw error;
      return data ?? [];
    },
  });
  const coordIds = new Set((coords.data ?? []).map((c) => c.id));
  const list = (members.data ?? []).filter((p) => p.active && !p.deleted_at && !coordIds.has(p.id));
  return (
    <div className="space-y-3">
      <div className="card-soft shadow-chunky p-4">
        <p className="text-sm font-semibold text-muted-foreground">{tr("Voluntarios en", "Volunteers in")} {colony.name}</p>
        <p className="font-display text-3xl font-semibold">{list.length}</p>
        {colony.whatsapp_group && /^(https?:\/\/)?(chat\.whatsapp\.com|wa\.me)\//i.test(colony.whatsapp_group.trim()) && (
          <a href={colony.whatsapp_group.trim().replace(/^(?!https?:\/\/)/i, "https://")} target="_blank" rel="noopener noreferrer"
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-mint font-display font-semibold text-mint-foreground">
            <MessageCircle className="size-5" /> {tr("Escribir al grupo de WhatsApp", "Message the WhatsApp group")}
          </a>
        )}
      </div>
      {(coords.data ?? []).length > 0 && (
        <div className="card-soft space-y-2 p-4">
          <p className="font-display text-lg font-semibold">{tr("Coordinación y Gestión", "Coordination & Management")}</p>
          {(coords.data ?? []).map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">{c.name}</span>
              {c.phone ? (
                <span className="flex gap-3 text-sm font-semibold">
                  <a href={`tel:${c.phone}`} className="flex items-center gap-1 text-primary"><Phone className="size-4" />{c.phone}</a>
                  <a href={`https://wa.me/${waNumber(c.phone)}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-mint"><MessageCircle className="size-4" />WhatsApp</a>
                </span>
              ) : <span className="text-sm text-muted-foreground">{tr("Sin teléfono", "No phone")}</span>}
            </div>
          ))}
        </div>
      )}
      {list.length === 0 && !members.isLoading && <Empty>{tr("Todavía no hay nadie en esta colonia.", "No one in this colony yet.")}</Empty>}
      {list.map((p, i) => (
        <div key={p.id} className={cn("card-soft flex gap-4 p-4", !p.active && "opacity-55")}>
          <div className={cn("grid size-14 shrink-0 place-items-center rounded-2xl font-display text-lg font-semibold", AVATAR[i % AVATAR.length])}>
            {initials(p.name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate font-display text-lg font-semibold">{p.name}</p>
              <span className={cn("shrink-0 rounded-md px-2 py-0.5 text-xs font-bold", p.active ? "bg-mint/15 text-mint" : "bg-secondary text-muted-foreground")}>
                {p.active ? tr("Activo", "Active") : tr("Inactivo", "Inactive")}
              </span>
            </div>
            {p.bio && <p className="text-sm text-muted-foreground">{p.bio}</p>}
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
              <span className="flex items-center gap-1"><Clock className="size-4 text-primary" />
                {p.shift_weekdays.length ? `${tr("Turno", "Shift")}: ${p.shift_weekdays.map((d) => LB.WEEKDAYS[d]).join(", ")}` : tr("Sin día fijo", "No fixed day")}
              </span>
              {p.phone ? (
                <a href={`tel:${p.phone}`} className="flex items-center gap-1 text-primary"><Phone className="size-4" />{p.phone}</a>
              ) : null}
              {p.phone && (
                <a href={`https://wa.me/${waNumber(p.phone)}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-mint"><MessageCircle className="size-4" />WhatsApp</a>
              )}
              {!p.phone && (
                <span className="flex items-center gap-1 text-muted-foreground"><Phone className="size-4" />{tr("Sin teléfono", "No phone")}</span>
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
