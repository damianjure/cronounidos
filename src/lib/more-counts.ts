import type { SupabaseClient } from "@supabase/supabase-js";
import { unreadNotes, visibleTabs } from "./entre-equipos";
import { levelLabel } from "./area-roles";
import type { NavContext } from "./nav";
import { loadPorAprobar } from "./por-aprobar";
import { noteList } from "./team-notes";

export type MoreCounts = { notas?: number; personas?: number };

/**
 * What «Más» shows as a counter: unread notes and accounts waiting for
 * approval. Each read degrades to «no counter» on its own: this only decides
 * what is shown, never what a person may open.
 */
export async function loadMoreCounts(
  client: SupabaseClient,
  orgId: string,
  userId: string,
  context: NavContext | null,
): Promise<MoreCounts> {
  const counts: MoreCounts = {};
  const reads: Promise<void>[] = [];
  if (context && visibleTabs(context).notas)
    reads.push(
      Promise.resolve(client.rpc("list_team_notes", { p_org: orgId })).then(
        (r) => {
          const parsed = noteList.safeParse(r.data);
          if (!r.error && parsed.success) {
            const n = unreadNotes(parsed.data);
            if (n) counts.notas = n;
          }
        },
      ),
    );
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
  if (context.special === "consulta") return "Consulta";
  return "";
}
