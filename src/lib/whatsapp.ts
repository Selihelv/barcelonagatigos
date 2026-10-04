import type { QueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import { parseIso } from "@/lib/labels";
import type { Shift } from "@/lib/queries";

/** Universal WhatsApp link with a ready-made message (user then picks the group). */
export const waUrl = (text: string) => `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;

/** Public app address used in shared messages. */
export const APP_URL = "https://barcelonagatigos.lovable.app";
/** Opens WhatsApp in the same tab (never blocked as a popup). */
export function shareToWhatsApp(text: string) {
  window.location.href = waUrl(text);
}

/** Plain success toast (WhatsApp sharing lives in permanent buttons). */
export function toastWithWhatsApp(message: string, _text?: string, _label?: string) {
  toast.success(message);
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
  recap: (colony: string, date: string, who: string, from: string, to: string, done: string[], pending: string[], skipped: string[] = [], notes: string[] = [], photos: (string | null)[] = []) => {
    const total = done.length + pending.length + skipped.length;
    let t = `✅ Visita finalizada\n📍 Colonia: ${colony}\n📅 Fecha: ${longDate(date)}\n👤 Voluntario: ${who}\n⏱ Horario: de ${from} a ${to}\n\n📋 Tareas completadas (${done.length}/${total}):`;
    t += done.length ? `\n${done.map((d) => `✓ ${d}`).join("\n")}` : "\n(ninguna)";
    if (skipped.length) t += `\n\n✕ No realizadas:\n${skipped.map((p) => `✕ ${p}`).join("\n")}`;
    if (pending.length) t += `\n\n⚠️ Quedan pendientes:\n${pending.map((p) => `• ${p}`).join("\n")}`;
    if (notes.length) t += `\n\n📝 Avisos para el relevo:\n${notes.map((n) => `• ${n}`).join("\n")}`;
    if (photos.length) {
      t += `\n\n📸 Fotos de la visita (${photos.length} ${photos.length === 1 ? "foto" : "fotos"}):\n${photos.map((c) => `• ${c?.trim() || "Foto de la visita"}`).join("\n")}`;
      t += `\n👉 Ver fotos en la app: ${APP_URL}/hoy`;
    }
    if (pending.length || skipped.length) t += `\n\n¡Gracias por la visita! 🐾`;
    else t += `\n\n¡Todas las tareas del día completadas! 🐾`;
    return t;
  },
  incident: (colony: string, title: string, description: string, who: string) =>
    `🚨 INCIDENCIA URGENTE\n📍 Colonia: ${colony}\n⚠️ ${title}${description ? `\n📝 ${description.slice(0, 200)}` : ""}\n👤 Avisa: ${who}\n\nPor favor, revisad los detalles en la app.`,
  kept: (colony: string, date: string, who: string) =>
    `👍 Ya no hace falta sustituto\n📍 Colonia: ${colony}\n📅 Fecha: ${longDate(date)}\n👤 ${who} mantiene su turno.`,
  lowStock: (colony: string, items: { name: string; quantity: number | string; min_quantity: number | string; unit: string }[]) =>
    `⚠️ Falta reposición en ${colony}\n${items.map((i) => `• ${i.name}: quedan ${Number(i.quantity)} ${i.unit} (mín. ${Number(i.min_quantity)})`).join("\n")}\n\n¿Alguien puede traer reposición? 🐾`,
};
