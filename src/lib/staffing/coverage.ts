import { z } from "zod";
export const matrixRows = z.array(
  z.object({
    meetingId: z.uuid(),
    teamId: z.uuid(),
    teamName: z.string(),
    roleId: z.uuid(),
    roleName: z.string(),
    priority: z.enum(["critical", "required", "optional"]),
    status: z.enum(["pending", "confirmed", "unavailable"]).nullable(),
  }),
);
export type MatrixRow = z.infer<typeof matrixRows>[number];
export function matrixSummary(rows: MatrixRow[]) {
  const required = rows.filter((r) => r.priority !== "optional");
  const confirmed = required.filter((r) => r.status === "confirmed").length;
  const criticalMissing = required.some(
    (r) => r.priority === "critical" && r.status !== "confirmed",
  );
  const percentage = required.length
    ? (confirmed / required.length) * 100
    : null;
  const color =
    percentage === null
      ? "gray"
      : percentage < 60
        ? "red"
        : percentage < 90 || criticalMissing
          ? "yellow"
          : "green";
  const label =
    percentage === null
      ? "Sin requeridos"
      : `${confirmed}/${required.length} confirmados${criticalMissing ? " · Falta crítico" : ""}`;
  return { label, color, confirmed, total: required.length };
}

// Count behind the coverage bar. The colour is matrixSummary's, so the rules
// stay in one place: optional posts are excluded and green needs every
// critical post confirmed.
export function coverageProgress(rows: MatrixRow[]) {
  const required = rows.filter((r) => r.priority !== "optional");
  const confirmed = required.filter((r) => r.status === "confirmed").length;
  return {
    confirmed,
    total: required.length,
    percent: required.length
      ? Math.round((confirmed / required.length) * 100)
      : 0,
    color: matrixSummary(rows).color,
    criticalMissing: required.some(
      (r) => r.priority === "critical" && r.status !== "confirmed",
    ),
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
export const FORBIDDEN_CODE = "42501";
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
