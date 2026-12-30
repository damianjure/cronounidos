import { z } from "zod";
export const matrixRows = z.array(
  z.object({
    meetingId: z.uuid(),
    teamId: z.uuid(),
    teamName: z.string(),
    roleId: z.uuid(),
    roleName: z.string(),
    priority: z.enum(["critical", "required", "optional"]),
    status: z
      .enum(["pending", "confirmed", "unavailable", "unsure"])
      .nullable(),
  }),
);
export type MatrixRow = z.infer<typeof matrixRows>[number];
/**
 * The arguments of `coverage_matrix` that cover the meetings from `first` on:
 * `p_to` is EXCLUSIVE and the database refuses a range that is empty or longer
 * than 42 days, so a read that ends on a meeting's own date fails with one day
 * and never covers the last meeting. Callers drop the rows of meetings beyond.
 */
export function coverageRange(first: string) {
  const end = new Date(`${first}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 42);
  return { p_from: first, p_to: end.toISOString().slice(0, 10) };
}
/**
 * The fewest `coverage_matrix` reads that reach every date (sorted, soonest
 * first): each starts on the first meeting the one before did not cover.
 */
export function coverageRanges(dates: string[]) {
  const ranges: ReturnType<typeof coverageRange>[] = [];
  for (const date of dates) {
    const last = ranges.at(-1);
    if (!last || date >= last.p_to) ranges.push(coverageRange(date));
  }
  return ranges;
}
// CONF-13: the single place that says what counts as required, confirmed and
// «critical missing» (optional posts are excluded).
function requiredStats(rows: MatrixRow[]) {
  const required = rows.filter((r) => r.priority !== "optional");
  return {
    total: required.length,
    confirmed: required.filter((r) => r.status === "confirmed").length,
    criticalMissing: required.some(
      (r) => r.priority === "critical" && r.status !== "confirmed",
    ),
  };
}
// AGENTS.md: red <60%, yellow 60–89%, green >=90% only when every critical post
// is confirmed, gray without required posts. Integer math, so the thresholds
// are exact (29/100 is 29%, never 28.999…), and the number shown is floored:
// 89.5% reads «89%», never «90%» painted yellow.
export type CoverageColor = "gray" | "red" | "yellow" | "green";
export function coveragePercent(confirmed: number, total: number) {
  return total ? Math.floor((confirmed * 100) / total) : null;
}
export function coverageColor(
  confirmed: number,
  total: number,
  criticalMissing: boolean,
): CoverageColor {
  if (!total) return "gray";
  if (confirmed * 100 < 60 * total) return "red";
  return confirmed * 100 < 90 * total || criticalMissing ? "yellow" : "green";
}
/** «Faltan 7 · 1 crítico · 1 no puede»: the line under a meeting in «Para atender». */
export function attentionDetail(m: {
  missing: number;
  criticalMissing: number;
  unavailable: number;
}) {
  const parts = [`${m.missing === 1 ? "Falta" : "Faltan"} ${m.missing}`];
  if (m.criticalMissing > 0)
    parts.push(
      `${m.criticalMissing} ${m.criticalMissing === 1 ? "crítico" : "críticos"}`,
    );
  if (m.unavailable > 0)
    parts.push(
      `${m.unavailable} ${m.unavailable === 1 ? "no puede" : "no pueden"}`,
    );
  return parts.join(" · ");
}
export function matrixSummary(rows: MatrixRow[]) {
  const { total, confirmed, criticalMissing } = requiredStats(rows);
  const percentage = coveragePercent(confirmed, total);
  const color = coverageColor(confirmed, total, criticalMissing);
  const label =
    percentage === null
      ? "Sin requeridos"
      : `${confirmed}/${total} confirmados${criticalMissing ? " · Falta crítico" : ""}`;
  return { label, color, confirmed, total };
}

// Count behind the coverage bar. The colour is matrixSummary's, so the rules
// stay in one place: optional posts are excluded and green needs every
// critical post confirmed.
export function coverageProgress(rows: MatrixRow[]) {
  const { total, confirmed, criticalMissing } = requiredStats(rows);
  return {
    confirmed,
    total,
    percent: coveragePercent(confirmed, total) ?? 0,
    color: coverageColor(confirmed, total, criticalMissing),
    criticalMissing,
  };
}

// U5: participants and groups count as ONE required row each (a group is a
// single position however many people it has); never critical, and no names.
export const participantCoverageRows = z.array(
  z.object({
    meetingId: z.uuid(),
    participantId: z.uuid(),
    label: z.string(),
    status: z.enum(["pending", "confirmed", "unavailable"]),
  }),
);
export type ParticipantCoverageRow = z.infer<
  typeof participantCoverageRows
>[number];

function unique(rows: ParticipantCoverageRow[]) {
  const seen = new Set<string>();
  return rows.filter(
    (r) => !seen.has(r.participantId) && !!seen.add(r.participantId),
  );
}

export function participantMatrixRows(
  rows: ParticipantCoverageRow[],
): MatrixRow[] {
  return unique(rows).map((r) => ({
    meetingId: r.meetingId,
    teamId: "participants",
    teamName: "Participantes",
    roleId: `participant:${r.label}`,
    roleName: r.label || "Participante",
    priority: "required" as const,
    status: r.status,
  }));
}

// SQLSTATE raised by participant_coverage for everyone who is not Producción
// or Admin: the expected answer, not a failure. Any other error means the
// counts would silently miss participants.
const FORBIDDEN_CODE = "42501";
export function participantCoverageFailed(
  error: { code?: string } | null | undefined,
  parsedOk: boolean,
) {
  if (error) return error.code !== FORBIDDEN_CODE;
  return !parsedOk;
}

// Calendar counts come from positions in SQL; participants are added per meeting.
export function withParticipants<
  T extends {
    id: string;
    total: number;
    confirmed: number;
    pending: number;
    unavailable: number;
  },
>(meetings: T[], rows: ParticipantCoverageRow[]): T[] {
  const mine = new Map<string, ParticipantCoverageRow[]>();
  for (const r of unique(rows))
    mine.set(r.meetingId, [...(mine.get(r.meetingId) ?? []), r]);
  return meetings.map((m) => {
    const list = mine.get(m.id) ?? [];
    return {
      ...m,
      total: m.total + list.length,
      confirmed:
        m.confirmed + list.filter((r) => r.status === "confirmed").length,
      pending: m.pending + list.filter((r) => r.status === "pending").length,
      unavailable:
        m.unavailable + list.filter((r) => r.status === "unavailable").length,
    };
  });
}

// Month overview shown above the matrix: totals plus the meetings that still
// need attention, both over what is still to come (a past meeting nobody closed
// can no longer be completed). Optional posts never count; participants arrive
// as rows.
export function monthCoverageStats(
  meetings: { id: string; title: string; date: string }[],
  rows: MatrixRow[],
  today: string,
) {
  const upcoming = meetings.filter((m) => m.date >= today);
  const ids = new Set(upcoming.map((m) => m.id));
  const required = rows.filter(
    (r) => r.priority !== "optional" && ids.has(r.meetingId),
  );
  const count = (list: MatrixRow[], status: MatrixRow["status"]) =>
    list.filter((r) => r.status === status).length;
  const criticalOpen = required.filter(
    (r) => r.priority === "critical" && r.status !== "confirmed",
  );
  const attention = upcoming
    .map((m) => {
      const own = required.filter((r) => r.meetingId === m.id);
      return {
        id: m.id,
        title: m.title,
        date: m.date,
        missing: own.length - count(own, "confirmed"),
        total: own.length,
        percent: coveragePercent(count(own, "confirmed"), own.length),
        pending:
          count(own, "pending") +
          count(own, "unsure") +
          own.filter((r) => !r.status).length,
        unavailable: count(own, "unavailable"),
        criticalMissing: own.filter(
          (r) => r.priority === "critical" && r.status !== "confirmed",
        ).length,
      };
    })
    .filter((m) => m.missing > 0)
    .sort(
      (a, b) =>
        Number(b.criticalMissing > 0) - Number(a.criticalMissing > 0) ||
        a.date.localeCompare(b.date),
    );
  const confirmed = count(required, "confirmed");
  return {
    meetings: meetings.length,
    total: required.length,
    confirmed,
    percent: coveragePercent(confirmed, required.length),
    pending: required.length - confirmed - count(required, "unavailable"),
    unavailable: count(required, "unavailable"),
    criticalOpen: criticalOpen.length,
    attention,
  };
}

/**
 * A month without required posts to complete: nothing is confirmed, there is
 * nothing to confirm. It never denies what the screen can show: «más» when a
 * finished meeting had posts, «requeridos» when there are only optional ones.
 */
export function noPostsText(month: {
  /** Teams the viewer leads when they only see those; null for the whole church. */
  teams: number | null;
  had: boolean;
  optional: boolean;
}) {
  const posts = `${month.had ? "más " : ""}puestos${month.optional ? " requeridos" : ""} este mes.`;
  if (month.teams === null) return `No hay ${posts}`;
  return month.teams > 1
    ? `Tus equipos no tienen ${posts}`
    : `Tu equipo no tiene ${posts}`;
}

/** The meeting «Puestos» shows: the chosen one, else the next, else the last. */
export function selectedMeetingId(
  meetings: { id: string; date: string }[],
  today: string,
  wanted?: string,
) {
  if (wanted && meetings.some((m) => m.id === wanted)) return wanted;
  const next = meetings.find((m) => m.date >= today);
  return (next ?? meetings.at(-1))?.id ?? "";
}

/** One meeting in a word: no required posts, all confirmed, or how many are left. */
export function meetingCoverageState(
  rows: MatrixRow[],
):
  | { kind: "none" }
  | { kind: "complete" }
  | { kind: "missing"; missing: number } {
  const { total, confirmed } = requiredStats(rows);
  if (!total) return { kind: "none" };
  return confirmed === total
    ? { kind: "complete" }
    : { kind: "missing", missing: total - confirmed };
}
