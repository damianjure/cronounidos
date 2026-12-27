import type { ReactNode } from "react";
import { AddToCalendar } from "@/components/calendar/add-to-calendar";
import { EmptyState } from "@/components/empty-state";
import { NoticeRow } from "@/components/bandeja/notice-row";
import { RetryNotice } from "@/components/retry-notice";
import { SubmitButton } from "@/components/submit-button";
import { TapList, TapRow } from "@/components/tap-row";
import { groupRowsByDay, historyHour } from "@/lib/action-history";
import {
  loadLeerData,
  noticeErrorMessages,
  noticeOkMessages,
  type BandejaAccess,
  type BandejaQuery,
  type LeerData,
} from "@/lib/bandeja-lectura";
import type { TeamNote } from "@/lib/team-notes";
import { noteErrorText } from "@/lib/team-notes";
import { changeNoteState } from "@/app/(interno)/notas/actions";
import { markAllNoticesRead } from "@/app/(interno)/avisos/actions";

type Item = { key: string; at: string; unread: boolean; row: ReactNode };

const dot = <span className="notice-dot" aria-hidden="true" />;

// A note is only who wrote it, when, and the meeting: its text, and above all
// a note with mentions, never goes into the list.
// With replies, the row speaks of the latest one and its time.
function noteActivity(n: TeamNote) {
  return n.lastReplyAt ?? n.createdAt;
}
function noteTitle(n: TeamNote) {
  if (!n.lastReplyAt) {
    return n.mine ? "Novedades en tu nota" : `${n.author} dejó una nota`;
  }
  if (n.lastReplyMine) return "Respondiste";
  const who = n.lastReplyAuthor ?? "Alguien";
  return n.mine ? `${who} respondió en tu nota` : `${who} respondió`;
}
function noteRow(n: TeamNote) {
  const detail = [
    historyHour(noteActivity(n)),
    `Para ${n.teams.join(" · ")}`,
    n.meetingTitle,
    n.withMentions ? "Con menciones" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <TapRow
      key={n.id}
      href={`/notas/${n.id}`}
      lead={n.unread ? dot : undefined}
      title={
        <>
          {n.unread && <span className="visually-hidden">Sin leer: </span>}
          {noteTitle(n)}
        </>
      }
      detail={detail}
    />
  );
}

function days(items: Item[]) {
  return groupRowsByDay(items, (i) => i.at).map((day) => {
    const fresh = day.rows.filter((i) => i.unread).length;
    return (
      <div key={day.key} className="notice-day-group">
        <h2 className="notice-day">
          {day.label}
          {fresh > 0 && ` · ${fresh} ${fresh === 1 ? "nuevo" : "nuevos"}`}
        </h2>
        <TapList>{day.rows.map((i) => i.row)}</TapList>
      </div>
    );
  });
}

/**
 * «Leer»: notices that only inform and notes, together, by day. What asks for
 * an answer is in «Responder»; a note is shown instead of its notice.
 */
export async function BandejaLeer({
  access,
  query,
  data = loadLeerData(access.client, access.orgId, access.user.id),
}: {
  access: BandejaAccess;
  query: BandejaQuery;
  /** The read the number of the tab is counted from, when the page made it. */
  data?: Promise<LeerData>;
}) {
  const { notices, notes, archived, failed } = await data;
  const items: Item[] = [
    ...notices.map((n) => ({
      key: n.notice.id,
      at: n.notice.created_at,
      unread: !n.notice.read_at,
      row: <NoticeRow key={n.notice.id} {...n} />,
    })),
    ...notes.map((n) => ({
      key: n.id,
      at: noteActivity(n),
      unread: n.unread,
      row: noteRow(n),
    })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const unread = items.filter((i) => i.unread);
  const read = items.filter((i) => !i.unread);
  const unreadNotices = notices.filter((n) => !n.notice.read_at).length;
  const unreadNotes = notes.filter((n) => n.unread).length;
  const ok = query.ok
    ? (noticeOkMessages[query.ok] ??
      (query.ok === "eliminada" ? "Nota eliminada." : "Listo."))
    : undefined;
  const error = query.error
    ? (noticeErrorMessages[query.error] ??
      noteErrorText[query.error] ??
      noticeErrorMessages.datos)
    : undefined;
  const nothing = !items.length && !archived.length;
  return (
    <>
      <div className="notice-filters">
        {unreadNotices > 0 ? (
          <form action={markAllNoticesRead}>
            <SubmitButton variant="ghost" pendingText="Marcando…">
              Marcar avisos leídos
            </SubmitButton>
          </form>
        ) : (
          <span />
        )}
        {/* A button, not a menu: a sheet opened from a menu closes with it. */}
        <AddToCalendar as="icon" />
      </div>
      {unreadNotes > 0 && (
        <p className="muted">Las notas se marcan como leídas al abrirlas.</p>
      )}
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
      {failed.notices && <RetryNotice text="No pudimos cargar tus avisos." />}
      {failed.notes && <RetryNotice text="No pudimos cargar las notas." />}
      {failed.state && !failed.notices && (
        <RetryNotice text="No pudimos comprobar qué avisos ya se contestaron." />
      )}
      {nothing && !failed.notices && !failed.notes ? (
        <EmptyState
          title="Nada por leer"
          hint="Cuando te asignen o cambie algo, te avisamos acá."
        />
      ) : (
        <>
          {unread.length > 0 ? (
            days(unread)
          ) : !failed.notices && !failed.notes && items.length > 0 ? (
            <EmptyState title="No tenés nada sin leer" />
          ) : null}
          {read.length > 0 && (
            <details className="panel">
              <summary>Anteriores · {read.length}</summary>
              {days(read)}
            </details>
          )}
          {archived.length > 0 && (
            <details className="panel" id="archivadas">
              <summary>Notas archivadas · {archived.length}</summary>
              {archived.map((n) => (
                <div key={n.id}>
                  <TapList>{noteRow(n)}</TapList>
                  <form action={changeNoteState}>
                    <input type="hidden" name="noteId" value={n.id} />
                    <input type="hidden" name="change" value="unarchive" />
                    <input type="hidden" name="volver" value="archivadas" />
                    <SubmitButton variant="outline">
                      Sacar de archivadas
                    </SubmitButton>
                  </form>
                </div>
              ))}
            </details>
          )}
        </>
      )}
    </>
  );
}
