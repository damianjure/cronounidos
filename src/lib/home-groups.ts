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
  | "team"
  | "participation"
  | "welcome"
  | "preparing"
  | "prepare-new"
  | "permissions-failed"
  | "up-to-date";

/**
 * The one card of «Ahora»: the first that applies, in this order — meeting in
 * progress, something that asks for an answer (invitation, proposal, rehearsal
 * invitation), the team's staffing (Responsable), the assignment to confirm, the account's first entry, the
 * meeting being prepared, then «Estás al día». `null` when nothing is urgent
 * but «Para vos» has pendientes (never «Estás al día» above a pending list).
 */
export function ahoraKind(input: {
  live: boolean;
  /** Invitations + Responsable proposals + rehearsal invitations waiting. */
  responses: number;
  showsAssignment: boolean;
  /** A team Responsable with the team's staffing for the next meeting. */
  teamStaffing?: boolean;
  welcome: boolean;
  /** Next meeting with its card, for whoever edits or follows area progress. */
  preparing: boolean;
  canEdit: boolean;
  permissionsFailed: boolean;
  forYouTotal: number;
  /** Assignments or upcoming meetings could not be read: never «al día». */
  readFailed: boolean;
}): AhoraKind | null {
  if (input.live) return "live";
  if (input.responses > 0) return "respond";
  if (input.teamStaffing) return "team";
  if (input.showsAssignment) return "participation";
  if (input.welcome) return "welcome";
  if (input.preparing) return "preparing";
  if (input.permissionsFailed) return "permissions-failed";
  if (input.canEdit) return "prepare-new";
  if (input.forYouTotal === 0 && !input.readFailed) return "up-to-date";
  return null;
}
