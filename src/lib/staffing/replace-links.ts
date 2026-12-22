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
