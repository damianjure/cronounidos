// Inicio in three groups: «Ahora» (one card), «Para vos» (at most 3) and
// «Después» (folded). Pure decisions only; the page owns the data and the
// permissions, so nothing here changes what a role sees.

/** «Para vos» shows at most this many pendientes (plan V2, etapa 6). */
export const FOR_YOU_LIMIT = 3;

/** The first FOR_YOU_LIMIT items, the total for the title and how many are left. */
export function forYou<T>(items: T[]) {
  return {
    shown: items.slice(0, FOR_YOU_LIMIT),
    total: items.length,
    more: Math.max(0, items.length - FOR_YOU_LIMIT),
  };
}

export type AhoraKind =
  | "live"
  | "respond"
  | "open-posts"
  | "team"
  | "participation"
  | "preparing"
  | "prepare-new"
  | "permissions-failed"
  | "up-to-date";

/**
 * The one card of «Ahora»: the first that applies, in this order — meeting in
 * progress, the person's own assignment to confirm, a post of their team to fill
 * in a draft, something that asks for an
 * answer (invitations, proposals and pending requests), the team's staffing,
 * the next meeting, then «Estás al día». Never «Estás al día» above a pending
 * list or when a required read failed.
 */
export function ahoraKind(input: {
  live: boolean;
  /** Invitations, Responsable proposals, rehearsal invitations and requests to answer. */
  responses: number;
  showsAssignment: boolean;
  /** Posts of a draft that the person's team was asked for and nobody holds yet. */
  openPosts?: boolean;
  /** A team Responsable with the team's staffing for the next meeting. */
  teamStaffing?: boolean;
  /** Next meeting for those who edit, follow area progress or serve as Pastor. */
  preparing: boolean;
  canEdit: boolean;
  permissionsFailed: boolean;
  forYouTotal: number;
  /** Assignments, upcoming meetings or requests could not be read: never «al día». */
  readFailed: boolean;
}): AhoraKind | null {
  if (input.live) return "live";
  if (input.showsAssignment) return "participation";
  if (input.openPosts) return "open-posts";
  if (input.responses > 0) return "respond";
  if (input.teamStaffing) return "team";
  if (input.preparing) return "preparing";
  if (input.permissionsFailed) return "permissions-failed";
  if (input.canEdit) return "prepare-new";
  if (input.forYouTotal === 0 && !input.readFailed) return "up-to-date";
  return null;
}
