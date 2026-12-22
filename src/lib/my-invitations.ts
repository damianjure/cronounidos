import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { offerList, type InvitationOffer } from "./invitation-offers";

// The three things a person is invited to: shown on Inicio and answered there
// or in Avisos. Every read is limited by the database to the person's own rows.
const rehearsalList = z.array(
  z.object({
    invitation_id: z.uuid(),
    title: z.string(),
    date: z.string(),
    start_local_time: z.string(),
    owner_team_name: z.string(),
    team_name: z.string(),
    // Set when the rehearsal moved after the team had accepted this day.
    previous_date: z.string().nullish(),
  }),
);
export type RehearsalInvite = z.infer<typeof rehearsalList>[number];

export type Invitations = {
  proposals: { id: string; team: string; proposedBy: string | null }[];
  offers: InvitationOffer[] | null;
  rehearsals: RehearsalInvite[];
  /** Teams the account already holds (said under the offers). */
  accepted: number;
  count: number;
  failed: boolean;
};

export async function loadInvitations(
  client: SupabaseClient,
  userId: string,
): Promise<Invitations> {
  const [rehearsalRaw, offersRaw, proposalRead] = await Promise.all([
    client.rpc("my_rehearsal_invitations"),
    client.rpc("my_invitation_offers"),
    client
      .from("team_responsible_proposals")
      .select("id,team_id,proposed_by")
      .eq("user_id", userId)
      .eq("status", "pending"),
  ]);
  const rehearsals = rehearsalList.safeParse(rehearsalRaw.data ?? []);
  const offers = offerList.safeParse(offersRaw.data ?? []);
  const rows = Array.isArray(proposalRead.data) ? proposalRead.data : [];
  const teams = rows.length
    ? ((
        await client
          .from("teams")
          .select("id,name")
          .in(
            "id",
            rows.map((r) => r.team_id as string),
          )
      ).data ?? [])
    : [];
  const proposals = rows.map((r) => ({
    id: r.id as string,
    team:
      (teams.find((t) => t.id === r.team_id)?.name as string) ?? "un equipo",
    proposedBy: null,
  }));
  const held =
    offers.success && offers.data.length > 0
      ? ((
          await client
            .from("area_roles")
            .select("team_id")
            .eq("user_id", userId)
        ).data ?? [])
      : [];
  return {
    proposals,
    offers: offers.success ? offers.data : null,
    rehearsals: rehearsals.success ? rehearsals.data : [],
    accepted: held.length,
    count:
      proposals.length +
      (offers.success ? offers.data.length : 0) +
      (rehearsals.success ? rehearsals.data.length : 0),
    failed: !!rehearsalRaw.error || !!offersRaw.error || !!proposalRead.error,
  };
}
