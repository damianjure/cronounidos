import type { SupabaseClient } from "@supabase/supabase-js";
import { areaLevels, levelLabel } from "./area-roles";
import type { NavContext } from "./nav";
import { loadPorAprobar } from "./por-aprobar";

export type MoreCounts = { personas?: number };

/**
 * What «Más» shows as a counter: accounts waiting for approval (unread notes
 * moved to the Bandeja). A failed read degrades to «no counter»: this only
 * decides what is shown, never what a person may open.
 */
export async function loadMoreCounts(
  client: SupabaseClient,
  orgId: string,
  userId: string,
  context: NavContext | null,
): Promise<MoreCounts> {
  const counts: MoreCounts = {};
  const reads: Promise<void>[] = [];
  if (context?.admin)
    reads.push(
      loadPorAprobar(client, orgId, userId).then((r) => {
        if (r.count) counts.personas = r.count;
      }),
    );
  await Promise.allSettled(reads);
  return counts;
}

/**
 * Everything the person is, for the header; never grants anything: «Admin»,
 * «Responsable · Multimedia, Sonido», «Pastor · Integrante · Música».
 */
export function roleLine(context: NavContext | null): string {
  if (!context) return "";
  if (context.admin) return "Admin";
  const teams = areaLevels.flatMap((level) => {
    const names = context.areas
      .filter((area) => area.level === level)
      .map((area) => area.name)
      .sort((a, b) => a.localeCompare(b, "es"));
    return names.length ? [`${levelLabel(level)} · ${names.join(", ")}`] : [];
  });
  return [context.special === "consulta" && "Pastor", ...teams]
    .filter(Boolean)
    .join(" · ");
}
