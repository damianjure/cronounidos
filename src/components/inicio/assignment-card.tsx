import { CalendarPlus, Download } from "lucide-react";
import Link from "next/link";
import { respondAssignments } from "@/app/(interno)/confirmaciones/actions";
import { AnswerButton } from "@/components/confirmations/answer-button";
import { DateTile } from "@/components/date-tile";
import { ChipPill } from "@/components/status-pill";
import { TapList, TapRow } from "@/components/tap-row";
import { Button } from "@/components/ui/button";
import { appPath } from "@/lib/app-path";
import type { expectedRows } from "@/lib/confirmations/model";
import { timeLabel } from "@/lib/date-label";
import type { ParticipationMeeting } from "@/lib/home-participation";
import { answerChip } from "@/lib/status-chip";

export type InlineAnswer = {
  personId: string;
  expected: ReturnType<typeof expectedRows>;
};

const answerHref = (meetingId: string) =>
  `/respuestas?tab=confirmar&meeting=${meetingId}`;

const CALENDAR_HREF = appPath("/api/calendario/mis-asignaciones");

function CalendarDownload() {
  return (
    <a href={CALENDAR_HREF} download>
      Agregar a mi calendario
    </a>
  );
}

/** The same download as a whole-row link, for lists of rows. */
function CalendarDownloadRow() {
  return (
    <TapList>
      <li className="tap-row tap-row-action">
        <a href={CALENDAR_HREF} download>
          <span className="tap-row-icon" aria-hidden="true">
            <CalendarPlus size={18} />
          </span>
          <span className="tap-row-text">
            <strong>Agregar a mi calendario</strong>
          </span>
          <Download size={18} aria-hidden="true" className="tap-row-arrow" />
        </a>
      </li>
    </TapList>
  );
}

/**
 * «Te toca»: the person's own pending assignment with its answer. Inicio draws
 * it in «Ahora» and the meeting draws it at the top; `volver` is where the
 * answer ends: Inicio by default, or «aqui», the page the card is on.
 */
export function AssignmentCard({
  assignment,
  inline,
  showCalendar,
  volver = "inicio",
  links = [],
}: {
  assignment: ParticipationMeeting;
  inline: InlineAnswer | null;
  showCalendar: boolean;
  volver?: "inicio" | "aqui";
  /** «Ver la música», «Ver el material»: one touch to what the person's team has here. */
  links?: { key: string; href: string; label: string }[];
}) {
  const hidden = inline && (
    <>
      <input type="hidden" name="volver" value={volver} />
      <input type="hidden" name="meetingId" value={assignment.id} />
      <input type="hidden" name="personId" value={inline.personId} />
      <input
        type="hidden"
        name="expected"
        value={JSON.stringify(inline.expected)}
      />
    </>
  );
  return (
    <div className="panel home-step" aria-labelledby="next-step-title">
      <div className="home-card-head">
        <DateTile date={assignment.date} kind="weekday" />
        <div>
          <h3 id="next-step-title">{assignment.title}</h3>
          <p className="muted">
            <time dateTime={assignment.startsAt}>
              {timeLabel(assignment.startsAt, "America/Argentina/Buenos_Aires")}
            </time>
            {assignment.post && ` · Te toca ${assignment.post}`}
          </p>
        </div>
      </div>
      <div className="home-step-actions answer-stack">
        {hidden ? (
          <>
            <form action={respondAssignments}>
              {hidden}
              <AnswerButton status="confirmed">Confirmar</AnswerButton>
            </form>
            <form action={respondAssignments}>
              {hidden}
              <AnswerButton status="unavailable" variant="outline">
                No puedo
              </AnswerButton>
            </form>
          </>
        ) : (
          <>
            <Button asChild>
              <Link
                href={answerHref(assignment.id)}
                aria-label={`Responder asignaciones de ${assignment.title}`}
              >
                Ver y confirmar
              </Link>
            </Button>
            <Link
              className="button button-outline"
              href={answerHref(assignment.id)}
            >
              Ver y avisar que no puedo
            </Link>
          </>
        )}
      </div>
      {links.length > 0 && (
        <p className="editor-toolbar">
          {links.map((link) => (
            <Link
              key={link.key}
              className="button button-outline"
              href={link.href}
            >
              {link.label}
            </Link>
          ))}
        </p>
      )}
      {showCalendar && (
        <p>
          <CalendarDownload />
        </p>
      )}
    </div>
  );
}

export function AssignmentDates({
  assignments,
  showCalendar,
}: {
  assignments: ParticipationMeeting[];
  showCalendar: boolean;
}) {
  return (
    <section className="inicio-group" aria-labelledby="fechas-title">
      <h2 id="fechas-title" className="inicio-group-title">
        Tus próximas fechas
      </h2>
      <TapList>
        {assignments.map((meeting) => (
          <TapRow
            key={meeting.id}
            href={
              meeting.status === "confirmed"
                ? `/cronograma/${meeting.id}/ver?volver=inicio`
                : answerHref(meeting.id)
            }
            lead={<DateTile date={meeting.date} kind="weekday" />}
            title={meeting.post ?? meeting.title}
            detail={meeting.post ? meeting.title : undefined}
            trail={<ChipPill chip={answerChip(meeting.status)} />}
          />
        ))}
      </TapList>
      {showCalendar && <CalendarDownloadRow />}
    </section>
  );
}
