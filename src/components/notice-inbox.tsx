import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import Link from "next/link";
import { AddToCalendar } from "@/components/calendar/add-to-calendar";
import { TapList, TapRow } from "@/components/tap-row";
import { SubmitButton } from "@/components/submit-button";
import { RetryNotice } from "@/components/retry-notice";
import { NoticeCountSync } from "@/components/notice-bell";
import { groupRowsByDay, historyHour } from "@/lib/action-history";
import { dateTimeLabel } from "@/lib/date-label";
import {
  isWaiting,
  ownConfirmationLabels,
  type confirmationLabels,
} from "@/lib/confirmations/model";

type ConfirmationStatus = keyof typeof confirmationLabels;
import {
  canRespond,
  isPlannerNotice,
  noticeLink,
  noticeText,
  isMoved,
  type AssignmentNotice,
} from "@/lib/notifications/model";
import {
  keepNotice,
  type NoticeFilter,
  type NoticeLane,
} from "@/lib/notifications/lanes";
import {
  cancelSwapFromNotice,
  decideSwapFromNotice,
  markAllNoticesRead,
  requestSwapFromNotice,
} from "@/app/(interno)/avisos/actions";

const zone = "America/Argentina/Buenos_Aires";

// Off for this version: members only answer and the team leader picks the
// replacement. The action, the data and the database stay wired.
const memberSwapProposals: boolean = false;

export type NoticeItem = {
  notice: AssignmentNotice;
  current: ConfirmationStatus | undefined;
  newest: boolean;
  lane: NoticeLane;
  /** The meeting was cancelled: the notice only informs. */
  cancelled?: boolean;
  /** The meeting already happened or was finished: nothing to answer. */
  past?: boolean;
};

/**
 * Avisos (Fase 6, pantalla 1, Mi propuesta): primero lo que pide una decisión,
 * con sus botones; después lo informativo en filas. Filtro «Sin leer / Todos»
 * y el calendario en un menú.
 */
export function NoticeInbox({
  items,
  filter,
  unread,
  userId,
  candidates,
  pending,
  meetingsUnread,
  ok,
  error,
}: {
  items: NoticeItem[];
  filter: NoticeFilter;
  unread: number;
  userId: string;
  candidates: Map<string, { person_id: string; name: string }[]>;
  pending: Map<string, string>;
  /** The meetings' state could not be read. */
  meetingsUnread?: boolean;
  ok?: string;
  error?: string;
}) {
  const shown = items.filter((i) => keepNotice(filter, i.notice));
  // Keep the closest actionable meeting first; its response lives in Avisos.
  const meetingAt = ({ notice }: NoticeItem) =>
    `${notice.payload_json.date} ${notice.payload_json.time ?? ""}`;
  const decide = shown
    .filter((i) => i.lane === "decide")
    .sort((a, b) => meetingAt(a).localeCompare(meetingAt(b)));
  const inform = shown.filter((i) => i.lane !== "decide");
  const infoRows = inform.filter((i) => i.lane === "row");
  const cards = inform.filter((i) => i.lane === "card");
  const card = ({
    notice,
    current,
    newest,
    lane,
    cancelled,
    past,
  }: NoticeItem) => {
    const text = noticeText(notice);
    const link = noticeLink(
      notice.kind,
      notice.meeting_id,
      notice.assignment_id,
    );
    const titleId = `aviso-${notice.id}`;
    return (
      <li
        key={notice.id}
        className={`panel notice-item${notice.read_at ? "" : " unread"}${lane === "decide" ? " notice-decide" : ""}`}
        aria-labelledby={titleId}
      >
        <h2 id={titleId}>
          {!notice.read_at && (
            <span className="visually-hidden">Sin leer: </span>
          )}
          {text.title}
        </h2>
        <p>{text.detail}</p>
        {past && <p className="muted">Reunión pasada</p>}
        <p className="muted">
          <time dateTime={notice.created_at}>
            {dateTimeLabel(notice.created_at, zone)}
          </time>
        </p>
        {newest &&
        current &&
        isWaiting(current) &&
        !cancelled &&
        notice.meeting_id &&
        canRespond(notice.kind) ? (
          <>
            {notice.kind === "schedule_changed" &&
              isMoved(notice.payload_json) && (
                <p>
                  <strong>Confirmá de nuevo.</strong>
                </p>
              )}
            <div className="notice-links">
              <Link
                className="button-text touch-link"
                href={`/respuestas?tab=confirmar&meeting=${notice.meeting_id}&notice=${notice.id}#respuesta-${notice.meeting_id}`}
                aria-describedby={titleId}
              >
                Responder
              </Link>
            </div>
          </>
        ) : newest && current && !isWaiting(current) ? (
          <p>
            Tu respuesta: <strong>{ownConfirmationLabels[current]}</strong>
            {" · "}
            <Link
              href={`/respuestas?tab=confirmar&meeting=${notice.meeting_id}&notice=${notice.id}#respuesta-${notice.meeting_id}`}
            >
              Cambiar respuesta
            </Link>
          </p>
        ) : null}
        {newest &&
          notice.assignment_id &&
          (pending.get(notice.assignment_id) === userId ? (
            <form action={cancelSwapFromNotice} className="answer-stack">
              <input type="hidden" name="noticeId" value={notice.id} />
              <p className="muted">
                Pediste un cambio. Te avisamos cuando lo resuelvan.
              </p>
              <SubmitButton variant="outline" aria-describedby={titleId}>
                Cancelar pedido
              </SubmitButton>
            </form>
          ) : memberSwapProposals &&
            (candidates.get(notice.assignment_id) ?? []).length ? (
            <details>
              <summary>Proponer reemplazo</summary>
              <form action={requestSwapFromNotice} className="field-grid">
                <RequiredLegend />
                <input type="hidden" name="noticeId" value={notice.id} />
                <label className="field">
                  <RequiredLabel>Persona del equipo</RequiredLabel>
                  <select name="personId" required defaultValue="">
                    <option value="" disabled>
                      Elegí a quién proponer
                    </option>
                    {candidates.get(notice.assignment_id)!.map((person) => (
                      <option key={person.person_id} value={person.person_id}>
                        {person.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Motivo (opcional)
                  <input name="note" maxLength={300} />
                </label>
                <div>
                  <SubmitButton aria-describedby={titleId}>
                    Enviar pedido de cambio
                  </SubmitButton>
                </div>
              </form>
            </details>
          ) : null)}
        {notice.kind === "planner_swap_request" &&
          notice.assignment_id &&
          (pending.has(notice.assignment_id) ? (
            <form action={decideSwapFromNotice} className="editor-toolbar">
              <input type="hidden" name="noticeId" value={notice.id} />
              <SubmitButton
                name="decision"
                value="approve"
                aria-describedby={titleId}
              >
                Aprobar cambio
              </SubmitButton>
              <SubmitButton
                name="decision"
                value="reject"
                variant="outline"
                aria-describedby={titleId}
              >
                Rechazar
              </SubmitButton>
            </form>
          ) : (
            <p className="muted">Este pedido ya fue resuelto.</p>
          ))}
        {(canRespond(notice.kind) || link || isPlannerNotice(notice.kind)) && (
          <div className="notice-links">
            {canRespond(notice.kind) && (
              <Link
                className="button-text touch-link"
                href={`/cronograma/${notice.meeting_id}/ver?volver=notificaciones`}
              >
                Ver reunión
              </Link>
            )}
            {link && (
              <Link className="button-text touch-link" href={link.href}>
                {link.label}
              </Link>
            )}
            {isPlannerNotice(notice.kind) && !link && (
              <Link
                className="button-text touch-link"
                href={`/cronograma/${notice.meeting_id}/personas`}
              >
                Gestionar puestos
              </Link>
            )}
          </div>
        )}
      </li>
    );
  };
  // One line per notice that only informs; the row opens where the notice
  // leads (the planner's seats, the note, the order...) or the meeting.
  const row = ({ notice, cancelled, past }: (typeof items)[number]) => {
    const text = noticeText(notice);
    const closed =
      cancelled && notice.kind !== "meeting_cancelled"
        ? "Reunión cancelada"
        : past
          ? "Reunión pasada"
          : null;
    if (closed) text.detail = [text.detail, closed].filter(Boolean).join(" · ");
    const link = noticeLink(
      notice.kind,
      notice.meeting_id,
      notice.assignment_id,
    );
    // The day is the group title, so the row only says the hour, first in its
    // detail line: the title keeps the whole width and does not break in two.
    const when = (
      <time className="notice-when" dateTime={notice.created_at}>
        {historyHour(notice.created_at)}
      </time>
    );
    const href =
      link?.href ??
      (isPlannerNotice(notice.kind)
        ? `/cronograma/${notice.meeting_id}/personas`
        : notice.meeting_id
          ? `/cronograma/${notice.meeting_id}/ver?volver=notificaciones`
          : null);
    const body = (
      <>
        {!notice.read_at ? (
          <span className="notice-dot" aria-hidden="true" />
        ) : null}
        <span className="tap-row-text">
          <strong>
            {!notice.read_at && (
              <span className="visually-hidden">Sin leer: </span>
            )}
            {text.title}
          </strong>
          <small>
            {when}
            {text.detail ? ` · ${text.detail}` : ""}
          </small>
        </span>
      </>
    );
    return href ? (
      <TapRow
        key={notice.id}
        href={href}
        lead={
          !notice.read_at ? (
            <span className="notice-dot" aria-hidden="true" />
          ) : undefined
        }
        title={
          <>
            {!notice.read_at && (
              <span className="visually-hidden">Sin leer: </span>
            )}
            {text.title}
          </>
        }
        detail={
          <>
            {when}
            {text.detail ? ` · ${text.detail}` : ""}
          </>
        }
      />
    ) : (
      <li key={notice.id} className="tap-row notice-plain">
        {body}
      </li>
    );
  };
  return (
    <>
      <NoticeCountSync count={unread} />
      <div className="page-heading page-heading-row">
        <div>
          <h1>Avisos</h1>
        </div>
        {unread > 0 && (
          <form action={markAllNoticesRead}>
            <SubmitButton
              variant="ghost"
              pendingText="Marcando…"
              aria-label="Marcar todo como leído"
            >
              Marcar leídos
            </SubmitButton>
          </form>
        )}
      </div>
      <div className="notice-filters">
        <nav className="folder-pills" aria-label="Qué avisos ver">
          <Link
            href="/avisos?ver=sin-leer"
            aria-current={filter === "sin-leer" ? "page" : undefined}
          >
            Sin leer {unread}
          </Link>
          <Link
            href="/avisos?ver=todos"
            aria-current={filter === "todos" ? "page" : undefined}
          >
            Todos
          </Link>
        </nav>
        {/* A button, not a menu: a sheet opened from a menu closes with it. */}
        <AddToCalendar as="icon" />
      </div>
      {ok && (
        <p className="notice" role="status">
          {ok}
        </p>
      )}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {meetingsUnread && (
        <RetryNotice text="No pudimos comprobar el estado de las reuniones." />
      )}
      {items.length === 0 ? (
        <section className="panel empty">
          <h2>Todavía no tenés avisos</h2>
          <p className="muted">
            Cuando te asignen o cambie algo, te avisamos acá.
          </p>
        </section>
      ) : shown.length === 0 ? (
        <section className="panel empty">
          <h2>No tenés avisos sin leer</h2>
          <p className="muted">
            <Link href="/avisos?ver=todos">Ver todos los avisos</Link>
          </p>
        </section>
      ) : (
        <>
          {decide.length > 0 && (
            <section className="notice-group" aria-labelledby="avisos-decidir">
              <h2 id="avisos-decidir">
                Necesitan tu decisión <span>{decide.length}</span>
              </h2>
              <ol className="notice-list">{decide.map(card)}</ol>
            </section>
          )}
          {inform.length > 0 && (
            <section className="notice-group" aria-labelledby="avisos-saber">
              <h2 id="avisos-saber">
                Para saber <span>{inform.length}</span>
              </h2>
              {groupRowsByDay(infoRows, (i) => i.notice.created_at).map(
                (day) => {
                  const fresh = day.rows.filter(
                    (i) => !i.notice.read_at,
                  ).length;
                  return (
                    <div key={day.key} className="notice-day-group">
                      <h3 className="notice-day">
                        {day.label}
                        {fresh > 0 &&
                          ` · ${fresh} ${fresh === 1 ? "nuevo" : "nuevos"}`}
                      </h3>
                      <TapList>{day.rows.map(row)}</TapList>
                    </div>
                  );
                },
              )}
              {cards.length > 0 && (
                <ol className="notice-list">{cards.map(card)}</ol>
              )}
            </section>
          )}
        </>
      )}
    </>
  );
}
