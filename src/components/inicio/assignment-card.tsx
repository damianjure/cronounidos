import Link from "next/link";
import { CalendarCheck, CalendarDays, ChevronRight } from "lucide-react";
import { respondAssignments } from "@/lib/confirmation-actions";
import { AddToCalendar } from "@/components/calendar/add-to-calendar";
import { AnswerButton } from "@/components/confirmations/answer-button";
import { answerDetail } from "@/components/confirmations/answer-detail";
import { GiveUp } from "@/components/inicio/give-up";
import { DateTile } from "@/components/date-tile";
import { ChipPill } from "@/components/status-pill";
import { TapList, TapRow } from "@/components/tap-row";
import { Button } from "@/components/ui/button";
import type { expectedRows } from "@/lib/confirmations/model";
import { dateLabel, timeLabel } from "@/lib/date-label";
import type { ParticipationMeeting } from "@/lib/home-participation";
import { answerChip } from "@/lib/status-chip";
import type { OwnTurn } from "@/lib/home-turn";
import { shortDayLabel } from "@/lib/home-emphasis";

export type InlineAnswer = {
  personId: string;
  expected: ReturnType<typeof expectedRows>;
  /** The posts those rows are, for the confirmation dialog. */
  posts?: string[];
};

const answerHref = (meetingId: string) =>
  `/bandeja?tab=responder&meeting=${meetingId}`;

/**
 * «Te toca»: Inicio links to the response card in the Bandeja. In the meeting
 * (`volver="aqui"`), it is one compact row on a plain panel and the answers,
 * the same forms, open under it (mockup approved on 22/12/2026).
 */
export function AssignmentCard({
  assignment,
  inline,
  volver = "inicio",
  links = [],
  emphasis,
  answered = false,
  turn,
  movedFrom,
  draftTime,
}: {
  assignment: ParticipationMeeting;
  inline: InlineAnswer | null;
  volver?: "inicio" | "aqui";
  /** «Ver la música», «Ver el material»: one touch to what the person's team has here. */
  links?: { key: string; href: string; label: string }[];
  /** Inicio's emphasis card (option 1): kicker, big title, when and «Te toca». */
  emphasis?: { kicker: string };
  /** Already answered: no question; `inline` then holds what can still be declined. */
  answered?: boolean;
  /** Inicio only: posts and notes of the person's own rows. */
  turn?: OwnTurn | null;
  /** The published date the person was told before this one. */
  movedFrom?: { date: string; time: string | null } | null;
  /** Editor only: the time the draft moves this meeting to. */
  draftTime?: string;
}) {
  const turnTime = timeLabel(
    assignment.turnStartsAt ?? assignment.startsAt,
    "America/Argentina/Buenos_Aires",
  );
  const time = (
    <time dateTime={assignment.turnStartsAt ?? assignment.startsAt}>
      {turnTime}
    </time>
  );
  const meeting = {
    title: assignment.title,
    date: assignment.date,
    time: turnTime,
  };
  const detail = answerDetail(meeting, inline?.posts);
  const answerFields = (personId: string) => (
    <>
      <input type="hidden" name="volver" value={volver} />
      <input type="hidden" name="meetingId" value={assignment.id} />
      <input type="hidden" name="personId" value={personId} />
    </>
  );
  const hidden = inline && (
    <>
      {answerFields(inline.personId)}
      <input
        type="hidden"
        name="expected"
        value={JSON.stringify(inline.expected)}
      />
    </>
  );
  const leaving = turn?.giveUp;
  const giveUp = leaving ? (
    <form action={respondAssignments}>
      {answerFields(leaving.personId)}
      {/* A new set of rows starts with everything ticked again. */}
      <GiveUp
        meeting={meeting}
        key={leaving.rows.map((row) => row.id).join()}
        rows={leaving.rows}
      />
    </form>
  ) : (
    hidden && (
      <form action={respondAssignments}>
        {hidden}
        <AnswerButton status="unavailable" variant="outline" detail={detail}>
          Ya no puedo
        </AnswerButton>
      </form>
    )
  );
  // Waiting and never answered: «Aún no lo sé» is still to be said.
  const canDoubt = inline?.expected.every((row) => row.status === "pending");
  // Inicio's card answers in place; the meeting's «Te toca» too.
  const answersHere = !!hidden && inline.expected.length > 0;
  const mixed = new Set(turn?.posts.map((post) => post.status)).size > 1;
  const materials = links.map((link) => (
    <Link key={link.key} className="button button-outline" href={link.href}>
      {link.label}
    </Link>
  ));
  // In Inicio's confirmed card the material is part of the one stack.
  const stacked = !!emphasis && answered;
  // Inside the meeting «Publicar» is the only filled button of the screen.
  const answerForms = answersHere && (
    <>
      <form action={respondAssignments}>
        {hidden}
        <AnswerButton
          status="confirmed"
          detail={detail}
          variant={volver === "aqui" ? "outline" : undefined}
        >
          {movedFrom
            ? `Confirmar el ${Number(assignment.date.slice(8))}`
            : "Confirmar"}
        </AnswerButton>
      </form>
      <form action={respondAssignments}>
        {hidden}
        <AnswerButton status="unavailable" variant="outline" detail={detail}>
          No puedo
        </AnswerButton>
      </form>
      {canDoubt && (
        <form action={respondAssignments}>
          {hidden}
          {/* The dark emphasis card keeps its own buttons. */}
          <AnswerButton
            status="unsure"
            variant={emphasis ? "outline" : "text"}
            detail={detail}
          >
            {volver === "aqui" ? "Aún no sé" : "Aún no lo sé"}
          </AnswerButton>
        </form>
      )}
    </>
  );
  const others = !!turn?.others && (
    <p>
      <Link href={`${answerHref(assignment.id)}#respuesta-${assignment.id}`}>
        Responder cada actividad ({turn.others})
      </Link>
    </p>
  );
  // Inside the meeting the title and the date are already on top: the row
  // only says what the person has to do, when, and how they answered.
  if (volver === "aqui" && !emphasis) {
    const moved = draftTime && (
      <span className="te-toca-note">
        Hora publicada. En el borrador pasa a las {draftTime}.
      </span>
    );
    const opens = answered ? !!giveUp : answersHere;
    const text = (
      <span className="te-toca-text">
        <strong id="next-step-title">
          Te toca{assignment.post && ` ${assignment.post}`} · {time}
        </strong>
        <span className="te-toca-state">
          {answered
            ? answerChip(assignment.status).label
            : assignment.status === "unsure"
              ? "Aún no sé"
              : "Sin responder"}
        </span>
        {turn?.notes.map((note) => (
          <span key={note.key} className="te-toca-note">
            «{note.text}»{note.by && <span className="muted"> {note.by}</span>}
          </span>
        ))}
        {!opens && moved}
      </span>
    );
    if (opens)
      return (
        <details className="te-toca-row">
          <summary>
            {text}
            <span className="button button-outline te-toca-toggle">
              {answered ? "Cambiar respuesta" : "Responder"}
              <span className="fold-chevron" aria-hidden="true" />
            </span>
          </summary>
          <div className="te-toca-answers">
            {moved}
            {answered ? (
              giveUp
            ) : (
              <div className="answer-stack answer-row">{answerForms}</div>
            )}
            {others}
          </div>
        </details>
      );
    return (
      <div className="te-toca-row te-toca-closed">
        {text}
        {!answered && (
          <Link
            className="button button-outline te-toca-toggle"
            href={answerHref(assignment.id)}
            aria-label={`Responder asignaciones de ${assignment.title}`}
          >
            Responder
          </Link>
        )}
        {others}
      </div>
    );
  }
  return (
    <div
      className={emphasis ? "panel home-step emphasis-card" : "panel home-step"}
      aria-labelledby="next-step-title"
    >
      {emphasis ? (
        <>
          <p className="home-next-kicker">{emphasis.kicker}</p>
          <h2 id="next-step-title">{assignment.title}</h2>
          {(answered || assignment.status === "unsure") && (
            <p>
              <ChipPill chip={answerChip(assignment.status)} />
            </p>
          )}
          {movedFrom ? (
            <>
              <p>Cambió la fecha</p>
              <dl className="emphasis-dates">
                <dt>Antes</dt>
                <dd>
                  <s>
                    {shortDayLabel(movedFrom.date)}
                    {movedFrom.time && ` · ${movedFrom.time}`}
                  </s>
                </dd>
                <dt>Ahora</dt>
                <dd>
                  {shortDayLabel(assignment.date)} · {time}
                </dd>
              </dl>
              {!answered && (
                <p className="muted">
                  Contestá de nuevo: una confirmación vale para un solo día.
                </p>
              )}
            </>
          ) : (
            <p className="emphasis-when">
              {shortDayLabel(assignment.date)} · {time}
            </p>
          )}
          {turn?.posts.some((post) => post.label) ? (
            <div className="emphasis-turn">
              <span>Te toca</span>
              {turn.posts.map((post) => (
                <strong key={post.key}>
                  {post.label}
                  {mixed && ` (${answerChip(post.status).label})`}
                </strong>
              ))}
            </div>
          ) : (
            assignment.post && (
              <p className="emphasis-turn">
                <span>Te toca</span>
                <strong>{assignment.post}</strong>
              </p>
            )
          )}
          {turn?.notes.map((note) => (
            <p key={note.key} className="emphasis-note">
              «{note.text}»
              {note.by && <span className="muted"> {note.by}</span>}
            </p>
          ))}
          {assignment.status === "unsure" && (
            <p className="muted">
              Te vamos a recordar 7 y 2 días antes de la reunión.
            </p>
          )}
        </>
      ) : (
        <div className="home-card-head">
          <DateTile date={assignment.date} kind="weekday" />
          <div>
            <h3 id="next-step-title">{assignment.title}</h3>
            <p className="muted">
              {time}
              {assignment.post && ` · Te toca ${assignment.post}`}
            </p>
            {draftTime && (
              <p className="muted">
                Hora publicada. En el borrador pasa a las {draftTime}.
              </p>
            )}
            {answered && <ChipPill chip={answerChip(assignment.status)} />}
          </div>
        </div>
      )}
      <div className="home-step-actions answer-stack">
        {answered ? (
          <>
            {/* Inside the meeting there is nothing to open. */}
            {volver === "inicio" && (
              <Button asChild>
                <Link href={`/cronograma/${assignment.id}/ver?volver=inicio`}>
                  {emphasis ? "Ver programa" : "Abrir reunión"}
                </Link>
              </Button>
            )}
            {stacked && materials}
            {giveUp}
          </>
        ) : volver === "inicio" && !answersHere ? (
          <Button asChild>
            <Link
              href={`${answerHref(assignment.id)}#respuesta-${assignment.id}`}
              aria-label={`Responder: ${assignment.title}`}
            >
              Responder
            </Link>
          </Button>
        ) : answersHere ? (
          answerForms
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
      {others}
      {!stacked && links.length > 0 && (
        <p className="editor-toolbar">{materials}</p>
      )}
    </div>
  );
}

type NearbyMeeting = {
  id: string;
  title: string;
  date: string;
  status: string;
};

/**
 * «Tus fechas»: the person's next dates and, last, the way to say which days
 * they can serve. With no date of their own it lists the next meetings.
 */
export function AssignmentDates({
  assignments,
  meetings,
  moreMeetings,
  failed,
  days,
  showCalendar,
  respond = false,
}: {
  assignments: ParticipationMeeting[];
  /** Shown only when there are no dates of their own. */
  meetings: NearbyMeeting[];
  /** How many meetings «Ver las N» opens; 0 when all are listed. */
  moreMeetings: number;
  failed: boolean;
  /** «Días que puedo servir»: whoever serves, not a Pastor with no team. */
  days: boolean;
  showCalendar: boolean;
  /** Coordinación and Admin: «Responder» on each date still to be answered. */
  respond?: boolean;
}) {
  const own = assignments.length > 0;
  return (
    <section className="inicio-group" aria-labelledby="fechas-title">
      <h2 id="fechas-title" className="inicio-group-title">
        {own || meetings.length === 0 ? "Tus fechas" : "Próximas"}
        {!own && moreMeetings > 0 && (
          <Link className="title-action" href="/cronograma">
            Ver las {moreMeetings}
          </Link>
        )}
      </h2>
      {own && respond ? (
        <TapList>
          {assignments.map((meeting) => (
            <RespondRow key={meeting.id} meeting={meeting} />
          ))}
        </TapList>
      ) : own ? (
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
      ) : (
        !failed &&
        meetings.length > 0 && (
          <TapList label="Próximas reuniones">
            {meetings.map((meeting) => (
              <TapRow
                key={meeting.id}
                href={`/cronograma/${meeting.id}/ver?volver=inicio`}
                lead={<DateTile date={meeting.date} />}
                title={meeting.title}
                // The tile shows the day; the full date is read once.
                detail={
                  <>
                    {meeting.status === "draft" ? "Borrador" : null}
                    <time className="visually-hidden" dateTime={meeting.date}>
                      {" "}
                      {dateLabel(meeting.date)}
                    </time>
                  </>
                }
              />
            ))}
          </TapList>
        )
      )}
      {own && respond && (
        <p>
          <Link className="button button-text" href="/cronograma">
            Ver todas las reuniones
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        </p>
      )}
      {own && !respond && (
        // With dates of their own the list shows no other meeting: one row opens them all.
        <TapList>
          <TapRow
            href="/cronograma"
            lead={
              <span className="tap-row-icon" aria-hidden="true">
                <CalendarDays size={18} />
              </span>
            }
            title="Ver todas las reuniones"
          />
        </TapList>
      )}
      {failed && (
        <p className="muted" role="status">
          No se pudieron cargar las próximas reuniones. Reintentá.
        </p>
      )}
      {days && (
        <TapList>
          <TapRow
            href="/mi-servicio?tab=disponibilidad"
            lead={
              <span className="tap-row-icon" aria-hidden="true">
                <CalendarCheck size={18} />
              </span>
            }
            title="Días que puedo servir"
            detail="Avisá antes de que te pregunten"
          />
        </TapList>
      )}
      {own && showCalendar && (
        <TapList>
          <li className="tap-row tap-row-action">
            <AddToCalendar as="row" />
          </li>
        </TapList>
      )}
    </section>
  );
}

/** A date of one's own: what and when, with «Responder» while it waits. */
function RespondRow({ meeting }: { meeting: ParticipationMeeting }) {
  const detail = [shortDayLabel(meeting.date), meeting.post]
    .filter(Boolean)
    .join(" · ");
  if (!meeting.pending)
    return (
      <TapRow
        href={`/cronograma/${meeting.id}/ver?volver=inicio`}
        title={meeting.title}
        detail={detail}
        trail={<ChipPill chip={answerChip(meeting.status)} />}
      />
    );
  return (
    <li className="tap-row">
      <div className="fecha-row">
        <span className="tap-row-text">
          <strong>{meeting.title}</strong>
          <small>
            {detail}
            {meeting.status === "unsure" && ` · ${answerChip("unsure").label}`}
          </small>
        </span>
        <Link
          className="button button-outline"
          href={answerHref(meeting.id)}
          aria-label={`Responder: ${meeting.title}`}
        >
          Responder
        </Link>
      </div>
    </li>
  );
}
