type Grant = {
  id: string;
  subject_user_id: string;
  permission: string;
  team_id: string | null;
};

/** The org-wide administration grant that keeps the organization reachable. */
export const isOrgAdminGrant = (g: Pick<Grant, "permission" | "team_id">) =>
  g.permission === "administer" && g.team_id === null;

/**
 * Approved accounts that would still administer after removing one grant.
 * A person with two administration grants counts once and keeps access.
 */
export function remainingAdmins(
  grants: Grant[],
  approvedUserIds: Set<string>,
  revokingId: string,
) {
  const left = new Set<string>();
  for (const g of grants)
    if (
      g.id !== revokingId &&
      isOrgAdminGrant(g) &&
      approvedUserIds.has(g.subject_user_id)
    )
      left.add(g.subject_user_id);
  return left.size;
}
