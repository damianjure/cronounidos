import { cache } from "react";
import { AfterAnswer } from "@/components/confirmations/after-answer";
import { AnsweredLine } from "@/components/inicio/answered-line";
import {
  AssignmentCard,
  type InlineAnswer,
} from "@/components/inicio/assignment-card";
import { requireAccess } from "@/lib/auth";
import { calendarAssignment } from "@/lib/calendar/ics";
import { timeLabel } from "@/lib/date-label";
import { isWaiting, leftWithTeam } from "@/lib/confirmations/model";
import {
  participationMeetings,
  type ParticipationMeeting,
} from "@/lib/home-participation";
import { loadDateChange, loadHomeTurn, type OwnTurn } from "@/lib/home-turn";
import { loadInlineAnswer, loadOwnRows } from "@/lib/own-answer";
import { argentinaDate } from "@/lib/schedule-list";
import { z } from "zod";

export type TeToca =
  | { kind: "none" }
  | { kind: "failed" }
  | {
      kind: "declined";
      meeting: Pick<ParticipationMeeting, "id" | "title" | "status">;
    }
  | {
      kind: "own";
      assignment: ParticipationMeeting;
      inline: InlineAnswer | null;
      /** The notes the manager left for this person's own rows. */
      turn?: OwnTurn | null;
      /** The day it was on before, while it waits for an answer again. */
      movedFrom?: { date: string; time: string | null } | null;
    };

const NONE: TeToca = { kind: "none" };

/**
 * The viewer's own assignment in this meeting, read the way Inicio
 * reads it (`my_assignment_calendar`: only the caller's rows, published plan)
 * plus, to answer from here, the caller's own rows of the meeting. Nothing of
 * anyone else is kept. A failed read is reported, never read as «no assignment».
 */
// Once per request: the editor starts it before its own reads.
export const loadTeToca = cache(async (id: string): Promise<TeToca> => {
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
    // Declined rows are not in the calendar: the saved rows say what happened.
    if (!assignment) {
      const own = await loadOwnRows(id);
      return own?.all.every(
        (row) => row.status === "unavailable" && !leftWithTeam(row),
      )
        ? {
            kind: "declined",
            meeting: { id, title: own.title, status: "unavailable" },
          }
        : NONE;
    }
    // Anything else undecided or confirmed still has something to say here.
    if (!assignment.pending && assignment.status !== "confirmed") return NONE;
    // Only the viewer's own rows: the waiting ones to answer (never over a
    // «no puedo»), or the confirmed ones to give up.
    const [inline, turn, movedFrom] = await Promise.all([
      loadInlineAnswer(
        id,
        assignment.pending ? isWaiting : (status) => status === "confirmed",
      ),
      loadHomeTurn(id, assignment.pending ? "waiting" : "confirmed"),
      assignment.pending
        ? loadDateChange(access.client, access.user.id, id, assignment.date)
        : null,
    ]);
    return { kind: "own", assignment, inline, turn, movedFrom };
  } catch {
    return { kind: "failed" };
  }
});

/** «Te toca» under the meeting tabs: the compact form of Inicio's card. */
export function TeTocaCard({
  read,
  draftTime,
}: {
  read: TeToca;
  /** Editor only: the draft's start time, which may differ from the published one. */
  draftTime?: string;
}) {
  if (read.kind === "failed")
    return (
      <p className="muted" role="status">
        No se pudo cargar tu asignación. Reintentá.
      </p>
    );
  return (
    <AfterAnswer
      line={
        read.kind === "declined" ? (
          <AnsweredLine meeting={read.meeting} showTitle={false} />
        ) : null
      }
      card={
        read.kind === "own" ? (
          <AssignmentCard
            assignment={read.assignment}
            inline={read.inline}
            turn={read.turn}
            movedFrom={read.movedFrom}
            volver="aqui"
            answered={!read.assignment.pending}
            draftTime={
              draftTime !==
              timeLabel(
                read.assignment.startsAt,
                "America/Argentina/Buenos_Aires",
              )
                ? draftTime
                : undefined
            }
          />
        ) : null
      }
    />
  );
}
