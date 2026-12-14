import type { PositionsBoard } from "./board";

/**
 * Opens a post in «Personas» with its team unfolded and, on an open meeting,
 * its assignment sheet: the same destination as a decline notice.
 */
export const postHref = (
  meetingId: string,
  assignmentId: string,
  positionId: string,
) =>
  `/cronograma/${meetingId}/personas?asignar=${assignmentId}#puesto-${positionId}`;

/** Assignment id → where to replace it, for the posts this person can staff. */
export function replaceLinks(
  meetingId: string,
  board: PositionsBoard | null,
): Record<string, string> {
  if (!board || board.view.closed) return {};
  return Object.fromEntries(
    board.view.teams
      .flatMap((team) => team.positions)
      .flatMap((p) =>
        p.assignment
          ? [[p.assignment.id, postHref(meetingId, p.assignment.id, p.id)]]
          : [],
      ),
  );
}
