import { z } from "zod";
import { isDbError, type DbErrorLike } from "@/lib/db-errors";
// V2 · etapa 4: consulta de disponibilidad por fecha.
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/**
 * First day that can be asked. The database refuses days before its own (UTC)
 * date and one refused day drops the whole request, so from 21:00 in Argentina
 * the current day is no longer offered.
 */
export function firstAskableDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** The next `count` Sundays (and today if it is one), as ISO days. */
export function upcomingSundays(from: string, count = 8): string[] {
  const start = new Date(`${from}T00:00:00Z`);
  const offset = (7 - start.getUTCDay()) % 7;
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(start.getTime() + (offset + i * 7) * 86400000);
    return d.toISOString().slice(0, 10);
  });
}

/** At least the next `count` Sundays, with the last month never cut short. */
export function sundaysByWholeMonth(from: string, count = 8): string[] {
  const listed = upcomingSundays(from, count);
  const month = listed[listed.length - 1]?.slice(0, 7);
  return upcomingSundays(from, count + 4).filter(
    (d, i) => i < count || d.slice(0, 7) === month,
  );
}

export const requestForm = z.object({
  teamId: z.uuid(),
  dates: z.array(isoDay).min(1, "Elegí al menos una fecha.").max(31),
});

/** Checked dates plus the optional free date, without duplicates. */
export function collectDates(form: FormData): string[] {
  const picked = form.getAll("dates").map(String);
  const extra = String(form.get("extra") ?? "").trim();
  return [...new Set([...picked, ...(extra ? [extra] : [])])].sort();
}

/**
 * The function asked of each person: fields `fn-<person id>` = role id, as
 * the form's selects send them. Empty when no select was shown.
 */
export function collectFunctions(form: FormData): Record<string, string> {
  const uuid = z.uuid();
  const result: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (!key.startsWith("fn-") || typeof value !== "string") continue;
    const person = key.slice(3);
    if (uuid.safeParse(person).success && uuid.safeParse(value).success)
      result[person] = value;
  }
  return result;
}

export const responseForm = z.object({
  teamId: z.uuid(),
  date: isoDay,
  response: z.enum(["can", "cannot"]),
});

export function availabilityError(error: DbErrorLike) {
  if (isDbError(error, "alreadyAssigned")) return "asignada";
  if (isDbError(error, "notRequested")) return "noconsultada";
  if (isDbError(error, "invalidDates")) return "fechas";
  if (isDbError(error, "nobodyToAsk")) return "nadie";
  if (isDbError(error, "forbidden")) return "permiso";
  return "guardar";
}

/** The next `count` dates (from `from`, inclusive) that fall on any of the
 * base's weekdays (0 = Sunday … 6 = Saturday), as ISO days. */
export function baseDates(
  weekdays: number[],
  from: string,
  count = 8,
): string[] {
  if (weekdays.length === 0) return [];
  const result: string[] = [];
  const day = new Date(`${from}T00:00:00Z`);
  for (let i = 0; result.length < count && i < 400; i++) {
    if (weekdays.includes(day.getUTCDay()))
      result.push(day.toISOString().slice(0, 10));
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return result;
}
