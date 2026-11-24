import type { MatrixRow } from "@/lib/staffing/coverage";

/**
 * How a team stands for one meeting, from the coverage matrix: required posts
 * confirmed out of required posts, and the names of the ones still missing.
 * `null` when the team has no required post in that meeting.
 */
export function teamStaffing(
  rows: MatrixRow[],
  teamId: string,
  meetingId: string,
) {
  const required = rows.filter(
    (r) =>
      r.teamId === teamId &&
      r.meetingId === meetingId &&
      r.priority !== "optional",
  );
  if (required.length === 0) return null;
  const missing = required
    .filter((r) => r.status !== "confirmed")
    .map((r) => r.roleName);
  return {
    confirmed: required.length - missing.length,
    total: required.length,
    missing,
  };
}

/** «Faltan Bajo y Voz 2» / «Falta Bajo»; lists at most three names. */
export function missingLine(missing: string[]) {
  if (missing.length === 0) return "Puestos cubiertos";
  const names = missing.slice(0, 3);
  const rest = missing.length - names.length;
  const list =
    names.length > 1
      ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`
      : names[0];
  return `${missing.length === 1 ? "Falta" : "Faltan"} ${list}${rest > 0 ? ` y ${rest} más` : ""}`;
}
