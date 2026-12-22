import { z } from "zod";
import { dateLabel } from "@/lib/date-label";
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Usá una fecha válida.");
const days = (from: string, to: string) =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000;
// What the form says when saving days fails; the page shows the same texts for
// the redirect-based actions.
export const unavailabilityErrors = {
  rango:
    "Revisá las fechas: hasta 180 días, sin pasado y la final después de la inicial.",
  permiso: "No tenés permiso para cargar la disponibilidad de esta persona.",
  guardar:
    "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
} as const;
// The same for the days answered in the list (public.set_day_answers).
export const dayAnswerErrors = {
  fechas:
    "Revisá los días: desde hoy, hasta dentro de un año y no más de 62 por vez.",
  viaje:
    "Uno de esos días es parte de un viaje. Quitá el viaje y volvé a intentar.",
} as const;
// Mirrors the database rules of public.add_unavailability.
export const availabilityRequest = z
  .object({
    personId: z.uuid(),
    startsOn: isoDay,
    endsOn: z.string(),
    note: z
      .string()
      .transform((value) => value.trim() || null)
      .refine((value) => !value || value.length <= 300, {
        message: "La nota admite hasta 300 caracteres.",
      }),
  })
  .transform((value) => ({ ...value, endsOn: value.endsOn || value.startsOn }))
  .superRefine((value, context) => {
    if (!isoDay.safeParse(value.endsOn).success)
      context.addIssue({
        code: "custom",
        path: ["endsOn"],
        message: "Usá una fecha válida.",
      });
    else if (days(value.startsOn, value.endsOn) < 0)
      context.addIssue({
        code: "custom",
        path: ["endsOn"],
        message: "La fecha final no puede ser anterior a la inicial.",
      });
    else if (days(value.startsOn, value.endsOn) > 180)
      context.addIssue({
        code: "custom",
        path: ["endsOn"],
        message: "Cargá hasta 180 días por vez.",
      });
  });
export function rangeLabel(startsOn: string, endsOn: string) {
  return startsOn === endsOn
    ? dateLabel(startsOn)
    : `del ${dateLabel(startsOn)} al ${dateLabel(endsOn)}`;
}
export function unavailableOn(
  rows: { person_id: string; starts_on: string; ends_on: string }[],
  day: string,
) {
  return new Set(
    rows
      .filter((row) => row.starts_on <= day && day <= row.ends_on)
      .map((row) => row.person_id),
  );
}
