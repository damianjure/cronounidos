import type { z } from "zod";
import type { areaOverviewSchema } from "./area-prep";

export type OverviewArea = z.infer<typeof areaOverviewSchema>[number];

// profiles.display_name defaults to this until the account is named.
const DEFAULT_NAME = "Nueva cuenta";

/** First word of the visible name, or null when there is nothing worth greeting. */
export function firstName(displayName: string | null | undefined) {
  const name = displayName?.trim();
  if (!name || name === DEFAULT_NAME) return null;
  return name.split(/\s+/)[0];
}

/** The pill on the main card: a draft says it is not published yet. */
export function meetingPill({
  status,
  live,
}: {
  status: string;
  live: boolean;
}) {
  if (live) return "En curso";
  return status === "draft" ? "Borrador · sin publicar" : "Publicada";
}

/**
 * The teams this meeting involves: the chosen ones plus any with posts, tasks
 * or already marked ready. `null` is a failed read: it keeps every team.
 */
export function meetingAreas(
  areas: OverviewArea[],
  chosen: string[] | null,
  withPosts: string[] | null,
) {
  if (!chosen || !withPosts) return areas;
  const taking = new Set([...chosen, ...withPosts]);
  return areas.filter(
    (a) => taking.has(a.teamId) || a.required > 0 || a.state === "ready",
  );
}

/**
 * «Equipo listo», marked by the Responsable in «Equipo», counts here too: the
 * preparation state alone kept saying «Pendiente» for a team already marked.
 */
export function withTeamMarks(
  areas: OverviewArea[],
  marks: { teamId: string; state: string }[] | null,
): OverviewArea[] {
  const ready = new Set(
    (marks ?? []).filter((m) => m.state === "ready").map((m) => m.teamId),
  );
  return areas.map((a) =>
    a.state === "pending" && ready.has(a.teamId) ? { ...a, state: "ready" } : a,
  );
}

/** «Equipos listos 1 de 2»: areas that do not take part are not counted. */
export function areasReady(areas: OverviewArea[]) {
  const taking = areas.filter((a) => a.state !== "not_involved");
  return {
    ready: taking.filter((a) => a.state === "ready").length,
    total: taking.length,
  };
}

/**
 * «Falta: Multimedia, Música y 2 más», below the teams' icons. Nothing while
 * none is ready («Sin empezar» says it) nor once they all are.
 */
export function missingTeamsLine(areas: OverviewArea[]) {
  const left = areas.filter((a) => a.state === "pending").map((a) => a.name);
  if (left.length === 0 || left.length === areasReady(areas).total) return null;
  return left.length > 3
    ? `Falta: ${left.slice(0, 2).join(", ")} y ${left.length - 2} más`
    : `Falta: ${left.join(", ")}`;
}

export const nextPendingArea = (areas: OverviewArea[]) =>
  areas.find((a) => a.state === "pending");
