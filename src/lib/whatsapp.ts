import type { QueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import { parseIso } from "@/lib/labels";
import type { Shift } from "@/lib/queries";

/** Opens the phone's share sheet (or WhatsApp) with a ready-made message. */
export async function shareToWhatsApp(text: string) {
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
}

/** Success toast with a one-tap "share to WhatsApp" button. */
export function toastWithWhatsApp(message: string, text: string, label = "📲 Avisar al grupo") {
  toast.success(message, {
    duration: 12000,
    action: { label, onClick: () => void shareToWhatsApp(text) },
  });
}

export const longDate = (iso: string) => format(parseIso(iso), "EEEE d 'de' MMMM", { locale: es });

export function findShift(qc: QueryClient, colonyId: string, id: string): Shift | undefined {
  for (const [, data] of qc.getQueriesData<Shift[]>({ queryKey: ["shifts", colonyId] })) {
    const s = Array.isArray(data) ? data.find((x) => x.id === id) : undefined;
    if (s) return s;
  }
  return undefined;
}

export const waMessages = {
  replacement: (colony: string, date: string, who: string) =>
    `🐾 Petición de sustitución\n📍 Colonia: ${colony}\n📅 Fecha: ${longDate(date)}\n👤 Voluntario asignado: ${who}\n\n¿Alguien puede cubrir este turno? Puedes aceptarlo directamente entrando a la app.`,
  covered: (colony: string, date: string, who: string, original: string) =>
    `✅ Turno cubierto\n📍 Colonia: ${colony}\n📅 Fecha: ${longDate(date)}\n🙌 ${who} cubrirá el turno${original ? ` de ${original}` : ""}.\n¡Muchas gracias por el relevo! 🐾`,
  arrived: (colony: string, who: string, time: string) =>
    `📍 En la colonia\n🐾 ${who} ha llegado a ${colony} a las ${time}.\n¡Empezamos con las tareas del día!`,
  incident: (colony: string, title: string, description: string, who: string) =>
    `🚨 INCIDENCIA URGENTE\n📍 Colonia: ${colony}\n⚠️ ${title}${description ? `\n📝 ${description.slice(0, 200)}` : ""}\n👤 Avisa: ${who}\n\nPor favor, revisad los detalles en la app.`,
};
