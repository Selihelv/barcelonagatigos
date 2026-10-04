import type { ReactNode } from "react";
import { useT, useLabels, useDateLocale, useLang, setLang } from "@/lib/i18n";
import { format } from "date-fns";
import { useProfileMap, type Shift } from "@/lib/queries";
import { SHIFT_STATUS_LABEL, parseIso } from "@/lib/labels";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<Shift["status"], string> = {
  scheduled: "bg-primary/10 text-primary",
  needs_replacement: "bg-tomato/10 text-tomato",
  covered: "bg-mint/15 text-mint",
  cancelled: "bg-secondary text-muted-foreground",
};
const BORDER: Record<Shift["status"], string> = {
  scheduled: "border-primary",
  needs_replacement: "border-tomato",
  covered: "border-mint",
  cancelled: "border-foreground/15",
};

export function ShiftCard({
  shift,
  showDate,
  showCalendarReplacement,
  visit,
  action,
}: {
  shift: Shift;
  showDate?: boolean;
  showCalendarReplacement?: boolean;
  visit?: "completed" | "present" | undefined;
  action?: ReactNode;
}) {
  const tr = useT();
  const LB = useLabels();
  const dl = useDateLocale();
  const name = useProfileMap();
  const replaced = shift.original_volunteer_id && shift.original_volunteer_id !== shift.volunteer_id;
  const badge = visit === "completed"
    ? { label: tr("Visita completada", "Visit completed"), style: "bg-mint/20 text-mint", border: "border-mint" }
    : visit === "present"
      ? { label: tr("En la colonia", "At the colony"), style: "bg-sky/20 text-sky", border: "border-sky" }
      : { label: LB.SHIFT_STATUS_LABEL[shift.status], style: STATUS_STYLE[shift.status], border: BORDER[shift.status] };
  return (
    <div className={cn("card-soft border-l-4 p-4", badge.border)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {showDate && (
            <p className="text-sm font-bold text-muted-foreground capitalize">
              {format(parseIso(shift.date), "EEEE d MMM", { locale: dl })}
            </p>
          )}
          {showCalendarReplacement && replaced && shift.status === "covered" ? (
            <>
              <p className="font-semibold">{name(shift.original_volunteer_id)} · {tr("Solicitó cambio", "Requested swap")}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {tr("Sustituye", "Covering")}: <b>{name(shift.replacement_volunteer_id ?? shift.volunteer_id)}</b>
              </p>
            </>
          ) : (
            <p className={cn("font-semibold", shift.status === "cancelled" && "line-through opacity-50")}>
              {shift.status === "needs_replacement" ? `${name(shift.original_volunteer_id ?? shift.volunteer_id)} ${tr("no puede asistir", "can't attend")}` : name(shift.volunteer_id)}
            </p>
          )}
        </div>
        <span className={cn("shrink-0 rounded-md px-2 py-0.5 text-sm font-semibold", badge.style)}>
          {badge.label}
        </span>
      </div>
      {!showCalendarReplacement && replaced && shift.status === "covered" && (
        <p className="mt-2 text-sm text-muted-foreground">
          Original: <b>{name(shift.original_volunteer_id)}</b> · {tr("Sustituto", "Cover")}: <b>{name(shift.replacement_volunteer_id)}</b>
        </p>
      )}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
