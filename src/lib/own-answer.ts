import {
  expectedRows,
  postNames,
  topActionRows,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import { loadConfirmationScope } from "@/lib/meeting-nav";

/**
 * The viewer's own rows of a meeting, the ones a card-level answer covers.
 * Null when they cannot be read or there are none: the card then offers no
 * inline answer and nothing of anyone else is kept.
 */
export async function loadOwnRows(meetingId: string) {
  try {
    const scope = await loadConfirmationScope(meetingId);
    if (!scope.snapshot || !scope.ownPersonId) return null;
    const all = scope.snapshot.assignments.filter(
      (row) => row.personId === scope.ownPersonId,
    );
    const rows = topActionRows(all);
    if (rows.length === 0) return null;
    return {
      personId: scope.ownPersonId,
      title: scope.snapshot.title,
      rows,
      all,
    };
  } catch {
    return null;
  }
}

/** The form data to answer the rows that pass `keep`, or null. */
export async function loadInlineAnswer(
  meetingId: string,
  keep: (status: ConfirmationRow["status"]) => boolean,
) {
  const own = await loadOwnRows(meetingId);
  const rows = own?.rows.filter((row) => keep(row.status)) ?? [];
  return own && rows.length > 0
    ? {
        personId: own.personId,
        expected: expectedRows(rows),
        posts: postNames(rows),
      }
    : null;
}
