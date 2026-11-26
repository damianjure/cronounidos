import type { ApprovedAccess } from "./board";

export type ReplacementProposal = {
  id: string;
  meeting_title: string;
  team_name: string;
  role_name: string;
  original_name: string;
};

/** Replacements somebody proposed to this person during a meeting. A failed read shows none. */
export async function loadReplacementProposals(
  access: ApprovedAccess,
): Promise<ReplacementProposal[]> {
  const result = await access.client.rpc("my_live_replacement_proposals");
  return Array.isArray(result.data)
    ? (result.data as ReplacementProposal[])
    : [];
}
