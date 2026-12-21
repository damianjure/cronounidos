// Inicio in three blocks: «Ahora» (one card), «Para hacer» (at most five rows)
// and «Tus fechas». Pure decisions only; the page owns the data and the
// permissions, so nothing here changes what a role sees.

/** «Para hacer» shows at most this many rows (simplificar por rol, etapa F). */
export const FOR_YOU_LIMIT = 5;

/**
 * The first row of «Para hacer»: how many things wait for an answer, from the
 * same list as the Bandeja's number. `null` is a read that failed: it says so
 * and never shows a number. Nothing waiting draws no row. When the cards above
 * already show some of them (`shownAbove`: how many, or true for one), the row
 * counts only the rest.
 */
export function bandejaRow(
  pending: number | null,
  shownAbove: boolean | number = 0,
) {
  const shown = Number(shownAbove);
  const rest = pending === null ? null : pending - shown;
  if (rest !== null && rest <= 0) return null;
  const more = shown > 0 ? " más" : "";
  return {
    tag: "Bandeja",
    label:
      rest === null
        ? "No pudimos leer lo que espera tu respuesta"
        : rest === 1
          ? `1 cosa${more} espera tu respuesta`
          : `${rest} cosas${more} esperan tu respuesta`,
    action: "Ver",
    description: "Abrir la Bandeja",
    href: "/bandeja",
  };
}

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
