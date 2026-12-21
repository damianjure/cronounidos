import type { SupabaseClient } from "@supabase/supabase-js";
import { levelLabel } from "./area-roles";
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

/** «Admin», «Responsable · Música»… for the header; never grants anything. */
export function roleLine(context: NavContext | null): string {
  if (!context) return "";
  if (context.admin) return "Admin";
  const own = context.areas[0];
  if (own) return `${levelLabel(own.level)} · ${own.name}`;
  if (context.special === "consulta") return "Pastor";
  return "";
}
