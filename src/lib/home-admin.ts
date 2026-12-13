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
  return status === "draft" ? "Borrador · sin publicar" : "Publicado";
}

/**
 * The teams this meeting involves: the chosen ones plus any with posts, tasks
 * or already marked ready. With none chosen, every team, as before.
 */
export function meetingAreas(
  areas: OverviewArea[],
  chosen: string[],
  withPosts: string[],
) {
  if (chosen.length === 0) return areas;
  const taking = new Set([...chosen, ...withPosts]);
  return areas.filter(
    (a) => taking.has(a.teamId) || a.required > 0 || a.state === "ready",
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

/** «Anfitriones · 0/3»; nothing to count when it has no tasks or stays out. */
export function areaChip(area: OverviewArea) {
  return area.state !== "not_involved" && area.required > 0
    ? `${area.name} · ${area.requiredDone}/${area.required}`
    : area.name;
}

export const nextPendingArea = (areas: OverviewArea[]) =>
  areas.find((a) => a.state === "pending");
