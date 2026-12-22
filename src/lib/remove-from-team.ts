import type { serverClient } from "@/lib/supabase/server";

// Owner decision of 22/12/2026: every screen that takes someone with an account
// off a team says the same thing before it happens.
const REMOVE_FROM_TEAM =
  "Pierde el acceso y los permisos que tenía en este equipo, y se quitan sus asignaciones futuras. Conserva su cuenta y sus otros equipos.";

export function removeFromTeamNote({
  responsible = false,
  proposed = false,
}: { responsible?: boolean; proposed?: boolean } = {}) {
  return [
    responsible && "Deja de ser Responsable.",
    REMOVE_FROM_TEAM,
    proposed && "También se cancela la propuesta de ser Responsable.",
  ]
    .filter(Boolean)
    .join(" ");
}

export const proposalKey = (teamId: string, personId: string) =>
  `${teamId}:${personId}`;

/** Pending «ser Responsable» proposals this account may read, by team and
 *  person. A failed read only drops the extra sentence, never the page. */
export async function loadPendingProposals(
  client: Awaited<ReturnType<typeof serverClient>>,
  orgId: string,
): Promise<Set<string>> {
  const proposals = await client
    .from("team_responsible_proposals")
    .select("team_id,user_id")
    .eq("org_id", orgId)
    .eq("status", "pending");
  const rows = (proposals.data ?? []) as { team_id: string; user_id: string }[];
  if (!rows.length) return new Set();
  const profiles = await client
    .from("profiles")
    .select("user_id,person_id")
    .eq("org_id", orgId)
    .in(
      "user_id",
      rows.map((r) => r.user_id),
    );
  const personOf = new Map(
    (profiles.data ?? []).map((p) => [p.user_id, p.person_id]),
  );
  return new Set(
    rows.flatMap((r) => {
      const person = personOf.get(r.user_id);
      return person ? [proposalKey(r.team_id, person)] : [];
    }),
  );
}
