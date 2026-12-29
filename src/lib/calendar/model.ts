import { z } from "zod";
import { calendarAssignment } from "@/lib/calendar/ics";
import { participationMeetings, postName } from "@/lib/home-participation";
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
  // Closed after running: it stays in the month, with nothing left to complete.
  finished: z.boolean().optional(),
  // What the caller had confirmed in a meeting already over; null if nothing.
  served: z
    .object({ role: z.string().nullable(), team: z.string().nullable() })
    .nullable()
    .optional(),
});
export const calendarSnapshot = z.object({
  meetings: z.array(calendarMeeting),
  upcoming: z.array(calendarMeeting).max(3),
});
/** The viewer's own turn: the post, if it still waits for an answer, and if it already was. */
export type OwnTurn = { post: string | null; pending: boolean; done?: true };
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
/** The turn of a meeting already over: `my_assignment_calendar` starts today. */
export function pastTurn({
  served,
}: Pick<z.infer<typeof calendarMeeting>, "served">): OwnTurn | undefined {
  return served
    ? { post: postName(served.role, served.team), pending: false, done: true }
    : undefined;
}
/** By day and start time; a meeting without a time goes last in its day. */
export function byDateAndTime(a: CalendarMeeting, b: CalendarMeeting) {
  const key = (row: CalendarMeeting) =>
    `${row.date} ${row.startLocalTime ?? "99:99"}`;
  return key(a).localeCompare(key(b));
}
/** Required posts still without a confirmation; 0 once the meeting or its day is over. */
export function missingPeople(row: CalendarMeeting, today: string) {
  return row.finished || row.date < today
    ? 0
    : Math.max(0, row.total - row.confirmed);
}
export function summary(row: CalendarMeeting) {
  // The coverage rule lives in one place (staffing/coverage.ts).
  const percentage = coveragePercent(row.confirmed, row.total);
  const color = coverageColor(row.confirmed, row.total, row.criticalMissing);
  const label =
    percentage === null
      ? "Sin puestos requeridos"
      : `${percentage}% · ${row.confirmed}/${row.total} confirmados${row.criticalMissing ? " · Falta un puesto crítico" : ""}`;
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
