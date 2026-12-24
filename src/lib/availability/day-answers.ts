import { z } from "zod";
import { sundaysByWholeMonth } from "@/lib/availability/dates";

/** What a person said about one day. No entry means «sin avisar». */
export type DayAnswer = "yes" | "no";
export type DayAnswers = Readonly<Record<string, DayAnswer>>;
/** Days touched since the last save; `null` clears the saved answer. */
export type DayDraft = Readonly<Record<string, DayAnswer | null>>;

// Mirrors public.set_day_answers.
const MAX_CHANGES = 62;
const HORIZON_DAYS = 366;
const DAY = 86400000;

type Absence = { starts_on: string; ends_on: string; note: string | null };

const plusDays = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY)
    .toISOString()
    .slice(0, 10);

/**
 * What the screen shows: the days as pills with their answer, the ones a trip
 * decides (`locked`), and the absences listed on their own because a pill
 * cannot tell them: several days, a note, or beyond the horizon.
 */
export function dayBoard<T extends Absence>(
  from: string,
  offered: string[],
  absences: T[],
  // Days answered to a question, outside this list.
  told: DayAnswers = {},
) {
  const last = plusDays(from, HORIZON_DAYS);
  const inside = (day: string) => day >= from && day <= last;
  const current = absences.filter((a) => a.ends_on >= from);
  const single = current
    .filter((a) => a.starts_on === a.ends_on && inside(a.starts_on))
    .map((a) => a.starts_on);
  const days = [
    ...new Set([
      ...sundaysByWholeMonth(from),
      ...offered.filter(inside),
      ...Object.keys(told).filter(inside),
      ...single,
    ]),
  ].sort();
  const trips = current.filter((a) => a.starts_on !== a.ends_on);
  const locked = days.filter((d) =>
    trips.some((t) => t.starts_on <= d && d <= t.ends_on),
  );
  const answers: Record<string, DayAnswer> = {};
  for (const d of offered) answers[d] = "yes";
  for (const d of [...single, ...locked]) answers[d] = "no";
  return {
    days,
    last,
    answers,
    told: Object.fromEntries(
      Object.entries(told).filter(([day]) => inside(day)),
    ),
    locked,
    trips: trips.map(({ starts_on, ends_on }) => [starts_on, ends_on]),
    listed: current.filter(
      (a) => a.starts_on !== a.ends_on || a.note || !inside(a.starts_on),
    ),
  };
}

/** One tap «puedo», two «no puedo», three clears it. */
export function nextAnswer(answer: DayAnswer | null | undefined) {
  if (!answer) return "yes";
  return answer === "yes" ? "no" : null;
}

/** The days whose answer differs from what is saved, ready to send. */
export function dayChanges(
  saved: DayAnswers,
  draft: DayDraft,
  locked: readonly string[] = [],
) {
  const changed = Object.keys(draft)
    .filter((d) => !locked.includes(d) && draft[d] !== (saved[d] ?? null))
    .sort();
  return {
    can: changed.filter((d) => draft[d] === "yes"),
    cannot: changed.filter((d) => draft[d] === "no"),
    clear: changed.filter((d) => draft[d] === null),
  };
}

/** After a save, a day the server changed follows the server again. */
export function keepDraft(
  before: DayAnswers,
  now: DayAnswers,
  draft: DayDraft,
) {
  return Object.fromEntries(
    Object.entries(draft).filter(([d]) => before[d] === now[d]),
  );
}

/** The button says what will be sent: «Avisar: 2 puedo · 1 no puedo». */
export function answersLabel(
  changes: ReturnType<typeof dayChanges>,
  mine: boolean,
) {
  const verb = mine ? "puedo" : "puede";
  const parts = [
    [changes.can.length, verb],
    [changes.cannot.length, `no ${verb}`],
    [changes.clear.length, "sin avisar"],
  ] as const;
  const said = parts.filter(([n]) => n > 0).map(([n, text]) => `${n} ${text}`);
  return said.length ? `Avisar: ${said.join(" · ")}` : null;
}

const realDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((d) => {
    const at = new Date(`${d}T12:00:00Z`);
    return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(d);
  });

export const dayAnswersForm = z
  .object({
    personId: z.uuid(),
    can: z.array(realDay),
    cannot: z.array(realDay),
    clear: z.array(realDay),
  })
  .refine(({ can, cannot, clear }) => {
    const all = [...can, ...cannot, ...clear];
    return (
      all.length > 0 &&
      all.length <= MAX_CHANGES &&
      new Set(all).size === all.length
    );
  });
