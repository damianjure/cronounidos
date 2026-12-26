import { NoticeTapRow } from "@/components/bandeja/notice-tap-row";
import { historyHour } from "@/lib/action-history";
import {
  isPlannerNotice,
  noticeLink,
  noticeText,
  type AssignmentNotice,
} from "@/lib/notifications/model";

// One line per notice that only informs; the row opens where the notice
// leads (the planner's seats, the note, the order...) or the meeting.
export function NoticeRow({
  notice,
  cancelled,
  past,
}: {
  notice: AssignmentNotice;
  /** The meeting was cancelled: the notice only informs. */
  cancelled?: boolean;
  /** The meeting already happened or was finished. */
  past?: boolean;
}) {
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
    notice.payload_json,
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
    <NoticeTapRow
      key={notice.id}
      noticeId={notice.id}
      unread={!notice.read_at}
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
}
