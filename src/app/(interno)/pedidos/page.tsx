import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { dateLabel, meetingOptionLabel } from "@/lib/date-label";
import { errorText } from "@/lib/music/errors";
import { requestList } from "@/lib/music/repertoire";
import { answerRequest, sendRequest } from "./actions";
import { EmptyState } from "@/components/empty-state";
import { EntreEquiposHeader } from "@/components/entre-equipos-tabs";
import { loadTabs } from "@/lib/entre-equipos";
import { DraftForm } from "@/components/draft-form";
import { CLOSED_MEETING_STATUSES } from "@/lib/request-meetings";
import { argentinaDate } from "@/lib/schedule-list";

export const metadata = { title: "Pedidos · Entre equipos" };

// Meeting titles like «ENP 2026 · Viernes 6 de noviembre» already carry the date.
function titleHasDate(title: string, date: string) {
  const month = dateLabel(date).split(" de ")[1];
  return Boolean(month) && title.toLowerCase().includes(month.toLowerCase());
}

export default async function Requests({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; respondidos?: string }>;
}) {
  const query = await searchParams;
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const today = argentinaDate();
  const [list, meetings, teams, pastors] = await Promise.all([
    a.client.rpc("list_requests"),
    a.client
      .from("meetings")
      .select("id,title,date")
      .is("parent_meeting_id", null)
      .gte("date", today)
      .not("status", "in", `(${CLOSED_MEETING_STATUSES.join(",")})`)
      .order("date")
      .limit(12),
    a.client.from("teams").select("id,name").eq("active", true).order("name"),
    a.client.rpc("pastor_recipients", { p_org: a.orgId }),
  ]);
  const rows = requestList.safeParse(list.data);
  if (list.error || !rows.success)
    throw new Error("No se pudieron cargar los pedidos.");
  const showAnswered = query.respondidos === "1";
  const inbox = rows.data.filter(
    (r) => (r.state === "answered") === showAnswered,
  );
  const tabs = await loadTabs(a.client, a.orgId, a.user.id, "pedidos", {
    requests: rows.data,
  });
  // pastor_recipients refuses non-senders: that doubles as the «can send» check.
  const canSend = !pastors.error;
  const pastorRows = (pastors.data ?? []) as {
    user_id: string;
    name: string;
  }[];
  return (
    <>
      <EntreEquiposHeader current="pedidos" state={tabs} />
      {query.ok && (
        <p className="notice" role="status">
          {query.ok === "enviado" ? "Pedido enviado." : "Respuesta enviada."}
        </p>
      )}
      {query.error && (
        <p className="notice" role="alert">
          {errorText[query.error] ?? errorText.datos}
        </p>
      )}
      <div className="editor-toolbar">
        <Link
          href="/pedidos"
          className="pill"
          aria-current={showAnswered ? undefined : "page"}
        >
          Pendientes
        </Link>
        <Link
          href="/pedidos?respondidos=1"
          className="pill"
          aria-current={showAnswered ? "page" : undefined}
        >
          Respondidos
        </Link>
      </div>
      <ul
        className="stack"
        style={{ listStyle: "none", padding: 0, margin: 0 }}
      >
        {inbox.map((r) => (
          <li className="panel" key={r.id}>
            <div className="editor-toolbar">
              <span className="pill">{r.to}</span>
            </div>
            <h2 className="item-title">{r.body}</h2>
            <p className="muted meta-line">
              {r.meetingTitle}
              {titleHasDate(r.meetingTitle, r.date)
                ? ""
                : ` · ${dateLabel(r.date)}`}
              {r.sender ? ` · ${r.sender}` : ""}
            </p>
            {r.answer && (
              <div className="quote-block">
                {r.state === "answered" && r.answeredBy ? (
                  <p className="quote-block-author">{r.answeredBy} respondió</p>
                ) : null}
                <p>{r.answer}</p>
              </div>
            )}
            {r.canAnswer && (
              <form action={answerRequest} className="stack">
                <input type="hidden" name="requestId" value={r.id} />
                <label className="field">
                  Escribí tu respuesta
                  <textarea name="text" required rows={3} maxLength={2000} />
                </label>
                <SubmitButton variant="outline">Responder</SubmitButton>
              </form>
            )}
          </li>
        ))}
      </ul>
      {!inbox.length && <EmptyState title="Nada por ahora" />}
      {canSend && (
        <details
          className="panel new-request"
          open={!rows.data.length || Boolean(query.error) || undefined}
        >
          <summary>+ Nuevo pedido</summary>
          <DraftForm
            action={sendRequest}
            userId={a.user.id}
            name="pedidos"
            className="stack"
          >
            <label className="field">
              Reunión
              <select name="meetingId" required>
                {(meetings.data ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {meetingOptionLabel(m.date, m.title)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Para
              <select name="to" required>
                {(teams.data ?? []).map((t) => (
                  <option key={t.id} value={`team:${t.id}`}>
                    {t.name}
                  </option>
                ))}
                {pastorRows.map((p) => (
                  <option key={p.user_id} value={`user:${p.user_id}`}>
                    Pastor · {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Pedido
              <textarea name="body" required rows={3} maxLength={1000} />
            </label>
            <SubmitButton>Enviar pedido</SubmitButton>
            <p className="muted">La primera respuesta lo cierra.</p>
          </DraftForm>
        </details>
      )}
    </>
  );
}
