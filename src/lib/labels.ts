import type { Database } from "@/integrations/supabase/types";

export type Enums = Database["public"]["Enums"];
export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

export const CATEGORY_LABEL: Record<Enums["incident_category"], string> = {
  sick_injured: "Gato enfermo/herido",
  food_water: "Comida o agua",
  infrastructure: "Infraestructura",
  material: "Material",
  behavior: "Comportamiento de los gatos",
  other: "Otro",
};

export const PRIORITY_LABEL: Record<Enums["incident_priority"], string> = {
  normal: "Normal",
  important: "Importante",
  urgent: "Urgente",
};

export const PRIORITY_ORDER: Record<Enums["incident_priority"], number> = {
  urgent: 0,
  important: 1,
  normal: 2,
};

export const STATUS_LABEL: Record<Enums["incident_status"], string> = {
  pending: "Pendiente",
  in_review: "En revisión",
  resolved: "Resuelta",
};

export const SHIFT_STATUS_LABEL: Record<Enums["shift_status"], string> = {
  scheduled: "Programado",
  needs_replacement: "Necesita sustituto",
  covered: "Sustituido",
  cancelled: "Cancelado",
};

export const CHANGE_LABEL: Record<string, string> = {
  uncovered: "Sustitución cancelada",
  created: "Turno creado",
  edited: "Turno modificado",
  cancelled: "Turno cancelado",
  needs_replacement: "Pidió sustituto",
  covered: "Turno cubierto",
};

/** Local (device) date as yyyy-MM-dd */
export function isoDate(d: Date = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseIso(s: string) {
  const [y = 1970, m = 1, d = 1] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : "");

export function initials(name?: string | null) {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export const WEEKDAYS_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const CATEGORY_LABEL_EN: Record<Enums["incident_category"], string> = {
  sick_injured: "Sick/injured cat",
  food_water: "Food or water",
  infrastructure: "Infrastructure",
  material: "Supplies",
  behavior: "Cat behaviour",
  other: "Other",
};
export const PRIORITY_LABEL_EN: Record<Enums["incident_priority"], string> = { normal: "Normal", important: "Important", urgent: "Urgent" };
export const STATUS_LABEL_EN: Record<Enums["incident_status"], string> = { pending: "Pending", in_review: "In review", resolved: "Resolved" };
export const SHIFT_STATUS_LABEL_EN: Record<Enums["shift_status"], string> = {
  scheduled: "Scheduled",
  needs_replacement: "Needs cover",
  covered: "Covered",
  cancelled: "Cancelled",
};
