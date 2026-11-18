import type { z } from "zod";
import type { staffing } from "./model";

type Staffing = z.infer<typeof staffing>;

/**
 * «5 de 7 confirmados» and what is still missing, for the door to «Puestos» in
 * Preparar · Personas. Optional posts are not counted, as in the coverage bar.
 * Null when the meeting has no required posts.
 */
export function positionsSummary(view: Staffing, showNames = 2) {
  const required = view.teams.flatMap((team) =>
    team.positions.filter((position) => position.priority !== "optional"),
  );
  if (required.length === 0) return null;
  const open = required.filter(
    (position) => position.assignment?.status !== "confirmed",
  );
  const confirmed = required.length - open.length;
  const names = open.slice(0, showNames).map((position) => position.role);
  const rest = open.length - names.length;
  const missing =
    open.length === 0
      ? null
      : `Faltan ${
          rest > 0
            ? `${names.join(", ")} y ${rest} más`
            : names.length > 1
              ? `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`
              : names[0]
        }`;
  return {
    headline: `${confirmed} de ${required.length} confirmados`,
    missing,
  };
}
