import type { SupabaseClient } from "@supabase/supabase-js";
import { loadTeamRequestInbox } from "@/lib/team-request-inbox";
import { loadTeamPersonRequests } from "@/lib/team-person-requests";
import { readAll } from "@/lib/read-all";

export type PendingAccount = {
  userId: string;
  personId: string | null;
  name: string;
  email: string | null;
};

type Profile = {
  display_name: string | null;
  email: string | null;
  person_id: string | null;
} | null;

const toAccount = (row: { user_id: string; profiles: unknown }) => {
  const profile = (
    Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
  ) as Profile;
  return {
    userId: row.user_id,
    personId: profile?.person_id ?? null,
    name: profile?.display_name || row.user_id,
    email: profile?.email ?? null,
  } satisfies PendingAccount;
};

/** Accounts waiting for approval: all the Bandeja needs of «Por aprobar». */
export async function loadPendingAccounts(
  client: SupabaseClient,
  orgId: string,
): Promise<PendingAccount[]> {
  const [pending, requests] = await Promise.all([
    readAll(
      () =>
        client
          .from("memberships")
          .select("id,user_id,profiles(display_name,email,person_id)")
          .eq("org_id", orgId)
          .eq("status", "pending"),
      ["id"],
    ),
    readAll(
      () =>
        client
          .from("directory_access_requests")
          .select("user_id,status")
          .eq("org_id", orgId),
      ["id"],
    ),
  ]);
  if (pending.error || requests.error)
    throw new Error("No se pudieron consultar las solicitudes.");
  // A pending account with an invitation still open is handled in
  // «Invitaciones», not here.
  const invited = new Set(
    (requests.data ?? [])
      .filter((r) => r.status !== "approved")
      .map((r) => r.user_id as string),
  );
  return (pending.data ?? [])
    .filter((m) => !invited.has(m.user_id))
    .map(toAccount);
}

/**
 * Everything «Por aprobar» shows and counts: accounts waiting for approval, the
 * requests to join a team, and the approved or suspended accounts that are not
 * linked to a person yet (they do not appear in the people list).
 */
export async function loadPorAprobar(
  client: SupabaseClient,
  orgId: string,
  userId: string,
) {
  const [pendingAccounts, accounts, teamRequests, personRequests] =
    await Promise.all([
      loadPendingAccounts(client, orgId),
      readAll(
        () =>
          client
            .from("memberships")
            .select("user_id,status,profiles(display_name,email,person_id)")
            .eq("org_id", orgId)
            .in("status", ["approved", "suspended"]),
        ["id"],
      ),
      loadTeamRequestInbox(client, orgId, null),
      loadTeamPersonRequests(client, orgId, null),
    ]);
  if (accounts.error)
    throw new Error("No se pudieron consultar las solicitudes.");
  const unlinked = (accounts.data ?? [])
    .map(toAccount)
    .filter((m) => !m.personId && m.userId !== userId);
  return {
    pendingAccounts,
    unlinked,
    teamRequests,
    personRequests,
    count:
      pendingAccounts.length +
      teamRequests.rows.length +
      personRequests.rows.filter((row) => row.status === "pending" && !row.mine)
        .length,
  };
}
export type PorAprobarData = Awaited<ReturnType<typeof loadPorAprobar>>;
