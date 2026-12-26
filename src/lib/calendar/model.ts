import { z } from "zod";
import { calendarAssignment } from "@/lib/calendar/ics";
import { participationMeetings } from "@/lib/home-participation";
import { argentinaDate } from "@/lib/schedule-list";
import { coverageColor, coveragePercent } from "@/lib/staffing/coverage";
const calendarMeeting = z.object({
  id: z.uuid(),
  title: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startLocalTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional(),
  draft: z.boolean(),
  hasDraftChanges: z.boolean(),
  typeName: z.string().nullable(),
  typeColor: z.string().regex(/^#[a-fA-F0-9]{6}$/),
  total: z.number().int().nonnegative(),
  confirmed: z.number().int().nonnegative(),
  pending: z.number().int().nonnegative(),
  unavailable: z.number().int().nonnegative(),
  vacant: z.number().int().nonnegative(),
  criticalMissing: z.boolean(),
  // Set for meetings owned by a team (rehearsals); absent for main meetings.
  teamName: z.string().nullable().optional(),
});
export const calendarSnapshot = z.object({
  meetings: z.array(calendarMeeting),
  upcoming: z.array(calendarMeeting).max(3),
});
/** The viewer's own turn in a meeting: the post, and if it still waits for an answer. */
export type OwnTurn = { post: string | null; pending: boolean };
export type CalendarMeeting = z.infer<typeof calendarMeeting> & {
  mine?: OwnTurn;
};
/** Rows of `my_assignment_calendar` (only the caller's, from today on) by meeting; null if unreadable. */
export function ownTurns(data: unknown): Map<string, OwnTurn> | null {
  const rows = z.array(calendarAssignment).safeParse(data);
  if (!rows.success) return null;
  return new Map(
    participationMeetings(
      // Whoever said «No puedo» no longer has that turn.
      rows.data.filter((row) => row.status !== "unavailable"),
      argentinaDate(),
      (startsAt) => argentinaDate(new Date(startsAt)),
    ).map(({ id, post, pending }) => [id, { post, pending }]),
  );
}
/** By day and start time; a meeting without a time goes last in its day. */
export function byDateAndTime(a: CalendarMeeting, b: CalendarMeeting) {
  const key = (row: CalendarMeeting) =>
    `${row.date} ${row.startLocalTime ?? "99:99"}`;
  return key(a).localeCompare(key(b));
}
/** Required posts still without a confirmation; 0 once the day is over. */
export function missingPeople(row: CalendarMeeting, today: string) {
  return row.date < today ? 0 : Math.max(0, row.total - row.confirmed);
}
export function summary(row: CalendarMeeting) {
  // The coverage rule lives in one place (staffing/coverage.ts).
  const percentage = coveragePercent(row.confirmed, row.total);
  const color = coverageColor(row.confirmed, row.total, row.criticalMissing);
  const label =
    percentage === null
      ? "Sin puestos requeridos"
      : `${percentage}% · ${row.confirmed}/${row.total} confirmados${row.criticalMissing ? " · Falta un rol crítico" : ""}`;
  return { percentage, color, label };
}
export function monthRange(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("Mes inválido");
  const [year, number] = month.split("-").map(Number);
  if (year < 2000 || year > 2100) throw new Error("Mes fuera de rango");
  const start = new Date(Date.UTC(year, number - 1, 1));
  const end = new Date(Date.UTC(year, number, 1));
  const previous = new Date(Date.UTC(year, number - 2, 1))
    .toISOString()
    .slice(0, 7);
  const next = end.toISOString().slice(0, 7);
  const days = Array.from(
    { length: new Date(Date.UTC(year, number, 0)).getUTCDate() },
    (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`,
  );
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
    previous,
    next,
    days,
    padding: (start.getUTCDay() + 6) % 7,
  };
}

export type CalendarFilter = "all" | "main" | "team";
export function calendarFilter(value: string | undefined): CalendarFilter {
  return value === "main" || value === "team" ? value : "all";
}
export function filterMeetings<T extends { teamName?: string | null }>(
  meetings: T[],
  filter: CalendarFilter,
) {
  if (filter === "all") return meetings;
  return meetings.filter((m) => (filter === "team") === Boolean(m.teamName));
}
