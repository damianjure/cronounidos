import {
  AssignmentCard,
  type InlineAnswer,
} from "@/components/inicio/assignment-card";
import { requireAccess } from "@/lib/auth";
import { calendarAssignment } from "@/lib/calendar/ics";
import { timeLabel } from "@/lib/date-label";
import { isWaiting } from "@/lib/confirmations/model";
import {
  participationMeetings,
  type ParticipationMeeting,
} from "@/lib/home-participation";
import { contenidoLinks, type ContenidoTab } from "@/lib/meeting-nav";
import { loadInlineAnswer } from "@/lib/own-answer";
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
 * The viewer's own assignment in this meeting, read the way Inicio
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
    // Declined rows are not in the calendar; anything else undecided or
    // confirmed still has something to say from here.
    if (
      !assignment ||
      (!assignment.pending && assignment.status !== "confirmed")
    )
      return NONE;
    // Only the viewer's own rows: the waiting ones to answer (never over a
    // «no puedo»), or the confirmed ones to give up.
    const inline = await loadInlineAnswer(
      id,
      assignment.pending ? isWaiting : (status) => status === "confirmed",
    );
    return { kind: "own", assignment, inline };
  } catch {
    return { kind: "failed" };
  }
}

/** «Te toca» at the top of the meeting: the same card as «Ahora» in Inicio. */
export function TeTocaCard({
  read,
  contents = [],
  draftTime,
}: {
  read: TeToca;
  /** Editor only: the draft's start time, which may differ from the published one. */
  draftTime?: string;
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
      volver="aqui"
      answered={!read.assignment.pending}
      draftTime={
        draftTime !==
        timeLabel(read.assignment.startsAt, "America/Argentina/Buenos_Aires")
          ? draftTime
          : undefined
      }
      links={contenidoLinks(read.assignment.id, contents)}
    />
  );
}
