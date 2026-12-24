import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll } from "@/lib/read-all";

const daysInMonth = (month: number, year: number | null) =>
  month === 2
    ? year === null ||
      (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0))
      ? 29
      : 28
    : [4, 6, 9, 11].includes(month)
      ? 30
      : 31;

const whole = (min: number, max: number) =>
  z.coerce.number().int().min(min).max(max);

// Day and month are required, the year is optional (S9). The year is the only
// part a person may leave out; an empty year becomes null.
export const birthdayInput = z
  .object({
    day: whole(1, 31),
    month: whole(1, 12),
    year: z.preprocess(
      (v) => (v === "" || v === undefined ? null : v),
      whole(1900, 2100).nullable(),
    ),
  })
  .refine((v) => v.day <= daysInMonth(v.month, v.year), {
    path: ["day"],
    message: "Esa fecha no existe.",
  });
export type Birthday = z.infer<typeof birthdayInput>;

const NOTE_MAX = 280;
export const noteInput = z
  .string()
  .trim()
  .max(NOTE_MAX)
  .transform((value) => value || null);

export function formatBirthday(b: Birthday) {
  const dd = String(b.day).padStart(2, "0");
  const mm = String(b.month).padStart(2, "0");
  return b.year === null ? `${dd}/${mm}` : `${dd}/${mm}/${b.year}`;
}

export type PersonPrivate = { birthday: Birthday | null; note: string | null };

// Reads through the caller's own client: RLS returns rows only for Admin, the
// Responsable de Programa and the Responsable of the person's team. Fails
// closed: any error yields no data rather than a partial or guessed map.
export async function readPersonPrivate(
  client: SupabaseClient,
  orgId: string,
): Promise<Map<string, PersonPrivate>> {
  const out = new Map<string, PersonPrivate>();
  try {
    const [birthdays, notes] = await Promise.all([
      readAll(
        () =>
          client
            .from("person_birthdays")
            .select("person_id,day,month,year")
            .eq("org_id", orgId),
        ["person_id"],
      ),
      readAll(
        () =>
          client
            .from("person_notes")
            .select("person_id,note")
            .eq("org_id", orgId),
        ["person_id"],
      ),
    ]);
    if (birthdays.error || notes.error) return out;
    for (const row of birthdays.data ?? [])
      out.set(row.person_id, {
        birthday: { day: row.day, month: row.month, year: row.year },
        note: null,
      });
    for (const row of notes.data ?? [])
      out.set(row.person_id, {
        birthday: out.get(row.person_id)?.birthday ?? null,
        note: row.note,
      });
  } catch {
    out.clear();
  }
  return out;
}
