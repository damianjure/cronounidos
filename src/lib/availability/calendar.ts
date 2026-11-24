import { z } from "zod";
import { shortDateLabel } from "@/lib/date-label";

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const DAY = 86400000;
const at = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export type MonthCell = { day: string; inMonth: boolean };

/** Weeks of a month, Monday first, padded with the neighbouring days. */
export function monthGrid(year: number, month: number): MonthCell[][] {
  const first = Date.UTC(year, month - 1, 1);
  const lead = (new Date(first).getUTCDay() + 6) % 7;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const total = Math.ceil((lead + last) / 7) * 7;
  const cells = Array.from({ length: total }, (_, i) => {
    const day = iso(first + (i - lead) * DAY);
    return { day, inMonth: day.slice(0, 7) === iso(first).slice(0, 7) };
  });
  return Array.from({ length: total / 7 }, (_, w) =>
    cells.slice(w * 7, w * 7 + 7),
  );
}

/** Every day covered by the saved ranges (capped, so a long range stays cheap). */
export function markedDays(
  ranges: { starts_on: string; ends_on: string }[],
  cap = 800,
) {
  const out = new Set<string>();
  for (const r of ranges) {
    for (
      let ms = at(r.starts_on);
      ms <= at(r.ends_on) && out.size < cap;
      ms += DAY
    )
      out.add(iso(ms));
  }
  return out;
}

export function shiftMonth(year: number, month: number, by: number) {
  const d = new Date(Date.UTC(year, month - 1 + by, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

const monthName = new Intl.DateTimeFormat("es-AR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
export function monthTitle(year: number, month: number) {
  const text = monthName.format(new Date(Date.UTC(year, month - 1, 1)));
  const plain = text.replace(" de ", " ");
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}

/** «14 y 21 dic», «7, 14 y 21 dic» (same month) or «28 nov y 5 dic». */
export function selectedLabel(days: string[]) {
  const sorted = [...days].sort();
  if (sorted.length === 0) return "";
  const months = new Set(sorted.map((d) => d.slice(0, 7)));
  if (months.size === 1) {
    const month = shortDateLabel(sorted[0]).replace(/^\d+\s*/, "");
    const nums = sorted.map((d) => String(Number(d.slice(8))));
    const head = nums.length > 1 ? nums.slice(0, -1).join(", ") : nums[0];
    return nums.length > 1
      ? `${head} y ${nums[nums.length - 1]} ${month}`
      : `${head} ${month}`;
  }
  const names = sorted.map((d) => shortDateLabel(d));
  return names.length > 1
    ? `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`
    : names[0];
}

export const MAX_PICKED_DAYS = 60;

/** The days sent by the calendar form: unique, valid, at most 60. */
export const pickedDays = z
  .array(isoDay)
  .min(1)
  .max(MAX_PICKED_DAYS)
  .transform((days) => [...new Set(days)].sort())
  .refine((days) =>
    days.every(
      (d) => new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d,
    ),
  );
