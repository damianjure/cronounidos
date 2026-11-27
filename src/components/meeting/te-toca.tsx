import {
  AssignmentCard,
  type InlineAnswer,
} from "@/components/inicio/assignment-card";
import { requireAccess } from "@/lib/auth";
import { calendarAssignment } from "@/lib/calendar/ics";
import {
  expectedRows,
  isWaiting,
  topActionRows,
} from "@/lib/confirmations/model";
import {
  participationMeetings,
  type ParticipationMeeting,
} from "@/lib/home-participation";
import { loadConfirmationScope } from "@/lib/meeting-nav";
import { contenidoLinks, type ContenidoTab } from "@/lib/meeting-nav";
import { argentinaDate } from "@/lib/schedule-list";
import { z } from "zod";

export type TeToca =
  | { kind: "none" }
  | { kind: "failed" }
  | {
      kind: "own";
      assignment: ParticipationMeeting;
      inline: InlineAnswer | null;
    };

const NONE: TeToca = { kind: "none" };

/**
 * The viewer's own pending assignment in this meeting, read the way Inicio
 * reads it (`my_assignment_calendar`: only the caller's rows, published plan)
 * plus, to answer from here, the caller's own rows of the meeting. Nothing of
 * anyone else is kept. A failed read is reported, never read as «no assignment».
 */
export async function loadTeToca(id: string): Promise<TeToca> {
  try {
    const access = await requireAccess();
    if (access.state !== "approved") return NONE;
    const response = await access.client.rpc("my_assignment_calendar");
    if (response.error) return { kind: "failed" };
    const rows = z.array(calendarAssignment).safeParse(response.data);
    if (!rows.success) return { kind: "failed" };
    const [assignment] = participationMeetings(
      rows.data.filter((row) => row.meeting_id === id),
      argentinaDate(),
      (startsAt) => argentinaDate(new Date(startsAt)),
    );
    if (!assignment?.pending) return NONE;
    let inline: InlineAnswer | null = null;
    try {
      const scope = await loadConfirmationScope(id);
      if (scope.snapshot && scope.ownPersonId) {
        // Only the rows still waiting, and only the viewer's: «Confirmar» never
        // overwrites a «no puedo» and never touches someone else's answer.
        const own = topActionRows(
          scope.snapshot.assignments.filter(
            (row) => row.personId === scope.ownPersonId,
          ),
        ).filter((row) => isWaiting(row.status));
        if (own.length > 0)
          inline = { personId: scope.ownPersonId, expected: expectedRows(own) };
      }
    } catch {
      /* the links to «Respuestas» keep working */
    }
    return { kind: "own", assignment, inline };
  } catch {
    return { kind: "failed" };
  }
}

/** «Te toca» at the top of the meeting: the same card as «Ahora» in Inicio. */
export function TeTocaCard({
  read,
  contents = [],
}: {
  read: TeToca;
  /** Música and Material of this meeting, in order (`loadMeetingContents`). */
  contents?: ContenidoTab[];
}) {
  if (read.kind === "none") return null;
  if (read.kind === "failed")
    return (
      <p className="muted" role="status">
        No se pudo cargar tu asignación. Probá de nuevo en un rato.
      </p>
    );
  return (
    <AssignmentCard
      assignment={read.assignment}
      inline={read.inline}
      showCalendar={false}
      volver="respuestas"
      links={contenidoLinks(read.assignment.id, contents)}
    />
  );
}
