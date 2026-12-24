import type { z } from "zod";
import { steppedAwayText, type staffing } from "./model";

type Staffing = z.infer<typeof staffing>;

type PendingItem = {
  id: string;
  title: string;
  detail: string;
  tone: "bad" | "warn";
  action: "Resolver" | "Asignar";
  href: string;
};

export type MeetingPending = {
  /** «Faltan 3 requeridos» / «Todo cubierto». */
  headline: string;
  /** «Proyección, Cámara y Letras» / «12 de 12 puestos requeridos confirmados». */
  detail: string;
  critical: number;
  ready: boolean;
  open: PendingItem[];
  /** Teams whose required posts are all confirmed. */
  resolved: string[];
};

const list = (names: string[]) =>
  names.length < 2
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;

/**
 * What is left to cover in a meeting, with the same count as «5 de 7
 * confirmados» in Personas: optional posts do not count, and a critical post
 * that is not confirmed blocks the green. Null when there are no required
 * posts. Each open item links to its row in Personas, with the filter that
 * opens its team.
 */
export function meetingPending(
  view: Staffing,
  meetingId: string,
  volver?: string,
): MeetingPending | null {
  const rows = view.teams.flatMap((team) =>
    team.positions
      .filter((position) => position.priority !== "optional")
      .map((position) => ({ team, position })),
  );
  if (rows.length === 0) return null;
  const href = (state: string, positionId: string) => {
    const params = new URLSearchParams({ estado: state });
    if (volver) params.set("volver", volver);
    return `/cronograma/${meetingId}/personas?${params}#puesto-${positionId}`;
  };
  const open = rows
    .filter(({ position }) => position.assignment?.status !== "confirmed")
    .map(({ team, position }): PendingItem => {
      const assignment = position.assignment;
      const kind = position.priority === "critical" ? "Crítico" : "Requerido";
      const state = !assignment
        ? "vacant"
        : assignment.status === "unavailable"
          ? "unavailable"
          : "pending";
      return {
        id: position.id,
        title: `${position.role} · ${team.name}`,
        detail: !assignment
          ? `${kind} · sin asignar`
          : assignment.status === "unavailable"
            ? `${kind} · ${steppedAwayText(assignment.personName, assignment.leftTeam)}`
            : `${kind} · ${assignment.personName} sin confirmar`,
        tone: position.priority === "critical" ? "bad" : "warn",
        action: assignment ? "Resolver" : "Asignar",
        href: href(state, position.id),
      };
    })
    // Critical first; the order of the meeting otherwise.
    .sort((a, b) => Number(b.tone === "bad") - Number(a.tone === "bad"));
  const critical = open.filter((item) => item.tone === "bad").length;
  const resolved = view.teams
    .filter((team) => {
      const required = team.positions.filter((p) => p.priority !== "optional");
      return (
        required.length > 0 &&
        required.every((p) => p.assignment?.status === "confirmed")
      );
    })
    .map((team) => team.name);
  if (open.length === 0)
    return {
      headline: "Todo cubierto",
      detail: `${rows.length} de ${rows.length} puestos requeridos confirmados`,
      critical: 0,
      ready: true,
      open,
      resolved,
    };
  const roles = open.slice(0, 3).map((item) => item.title.split(" · ")[0]);
  const rest = open.length - roles.length;
  return {
    headline:
      open.length === 1
        ? "Falta 1 requerido"
        : `Faltan ${open.length} requeridos`,
    detail: rest > 0 ? `${roles.join(", ")} y ${rest} más` : list(roles),
    critical,
    ready: false,
    open,
    resolved,
  };
}
