import { shortDayLabel } from "@/lib/home-emphasis";
import { DateTile } from "@/components/date-tile";
import { EmptyState } from "@/components/empty-state";
import { markRequestNoticesRead } from "@/components/requests/mark-notices-read";
import { RetryNotice } from "@/components/retry-notice";
import { StatusPill } from "@/components/status-pill";
import { TapList, TapRow } from "@/components/tap-row";
import type { BandejaAccess, BandejaQuery } from "@/lib/bandeja-lectura";
import { asksMe, agoLabel } from "@/lib/entre-equipos";
import { errorText } from "@/lib/music/errors";
import { requestList } from "@/lib/music/repertoire";
import { noteErrorText, noteList, type TeamNote } from "@/lib/team-notes";

type Request = ReturnType<typeof requestList.parse>[number];

function requestItem(r: Request) {
  return (
    <li className="request-item" key={r.id} id={`pedido-${r.id}`}>
      <div className="request-item-meta">
        <DateTile date={r.date} />
        {r.outcome === "past" || r.outcome === "cancelled" ? (
          <StatusPill tone="neutral" icon="clock">
            Cerrado
          </StatusPill>
        ) : r.state === "answered" ? (
          <StatusPill tone="ok" icon="check">
            Resuelto
          </StatusPill>
        ) : (
          <StatusPill tone="neutral" icon="clock">
            Sin respuesta
          </StatusPill>
        )}
      </div>
      <span className="request-item-text">
        <small>{`${r.mine ? "A" : `De ${r.sender ?? "otra persona"} a`} ${r.to} · ${r.meetingTitle} · ${shortDayLabel(r.date)}`}</small>
        <strong>{r.body}</strong>
      </span>
      {r.answer && (
        <div className="quote-block">
          {r.state === "answered" && r.answeredBy ? (
            <p className="quote-block-author">{r.answeredBy} respondió</p>
          ) : null}
          <p>{r.answer}</p>
        </div>
      )}
    </li>
  );
}

// An own note shows its text, unless it carries mentions: then the list only
// says who it was for.
function noteRow(n: TeamNote) {
  const ago = agoLabel(n.createdAt);
  return (
    <TapRow
      key={n.id}
      href={`/notas/${n.id}`}
      title={
        n.withMentions
          ? `Nota para ${n.teams.join(" · ")}`
          : n.body.length > 140
            ? `${n.body.slice(0, 140)}…`
            : n.body
      }
      detail={[
        n.withMentions ? "Con menciones" : `Para ${n.teams.join(" · ")}`,
        n.meetingTitle,
        n.replyCount
          ? `${n.replyCount} ${n.replyCount === 1 ? "respuesta" : "respuestas"}`
          : "Sin respuestas",
        ago,
      ]
        .filter(Boolean)
        .join(" · ")}
    />
  );
}

const group = (title: string, count: number, children: React.ReactNode) => (
  <section className="notice-group" aria-label={title}>
    <h2>
      {title} <span>{count}</span>
    </h2>
    {children}
  </section>
);

/** My requests and notes, so the page can ask for them with its own reads. */
export const loadEnviado = (access: BandejaAccess) =>
  Promise.all([
    access.client.rpc("list_requests"),
    access.client.rpc("list_team_notes", { p_org: access.orgId }),
  ]);

/**
 * «Enviado»: my notes and my requests with their state. The resolved ones come
 * open, so the answer is read without another tap; the requests of other teams
 * (only what the database already shows this person) stay folded.
 */
export async function BandejaEnviado({
  access,
  query,
  read = loadEnviado(access),
}: {
  access: BandejaAccess;
  query: BandejaQuery;
  read?: ReturnType<typeof loadEnviado>;
}) {
  const [requestRead, noteRead] = await read;
  const requests = requestList.safeParse(requestRead.data);
  const notes = noteList.safeParse(noteRead.data);
  const requestsFailed = !!requestRead.error || !requests.success;
  const notesFailed = !!noteRead.error || !notes.success;
  const all = requests.success && !requestRead.error ? requests.data : [];
  // What I have to answer is in Responder; here only what I sent or can see.
  const visible = all.filter((r) => !asksMe(r));
  const waiting = visible.filter((r) => r.mine && r.state === "pending");
  const resolved = visible.filter((r) => r.mine && r.state === "answered");
  const others = visible.filter((r) => !r.mine);
  // Opening the resolved ones is reading the answers: their notices stop nagging.
  await markRequestNoticesRead(
    access.client,
    resolved.map((r) => r.meetingId),
    ["request_answered"],
  );
  const own =
    notes.success && !noteRead.error
      ? notes.data.filter((n) => n.mine && !n.archived)
      : [];
  const ok = query.ok
    ? ({
        enviado: "Pedido enviado.",
        respondido: "Respuesta enviada.",
        eliminada: "Nota eliminada.",
      }[query.ok] ?? "Listo.")
    : undefined;
  const error = query.error
    ? (noteErrorText[query.error] ??
      errorText[query.error] ??
      noteErrorText.datos)
    : undefined;
  const nothing =
    !waiting.length && !own.length && !resolved.length && !others.length;
  return (
    <>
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
      {requestsFailed && <RetryNotice text="No pudimos cargar tus pedidos." />}
      {notesFailed && <RetryNotice text="No pudimos cargar tus notas." />}
      {waiting.length > 0 &&
        group(
          "Pedidos",
          waiting.length,
          <ul className="request-cards">{waiting.map(requestItem)}</ul>,
        )}
      {own.length > 0 &&
        group("Notas", own.length, <TapList>{own.map(noteRow)}</TapList>)}
      {nothing && !requestsFailed && !notesFailed && (
        <EmptyState
          title="Nada enviado"
          hint="Tus notas y pedidos aparecen acá."
        />
      )}
      {resolved.length > 0 && (
        <details className="panel" open>
          <summary>Resueltos · {resolved.length}</summary>
          <ul className="request-cards">{resolved.map(requestItem)}</ul>
        </details>
      )}
      {others.length > 0 && (
        <details className="panel">
          <summary>De otros equipos · {others.length}</summary>
          <ul className="request-cards">{others.map(requestItem)}</ul>
        </details>
      )}
    </>
  );
}
