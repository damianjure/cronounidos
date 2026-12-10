import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { meetingOptionLabel } from "@/lib/date-label";
import { errorText } from "@/lib/music/errors";
import { requestList } from "@/lib/music/repertoire";
import { answerRequest, sendRequest } from "./actions";
import { EmptyState } from "@/components/empty-state";
import { EntreEquiposHeader } from "@/components/entre-equipos-tabs";
import {
  defaultRequestFolder,
  loadTabs,
  requestFolder,
  asksMe,
  requestsIn,
  type RequestFolder,
} from "@/lib/entre-equipos";
import { OpenSheetButton, SheetDialog } from "@/components/account-sheet";
import { DateTile } from "@/components/date-tile";
import { StatusPill } from "@/components/status-pill";
import { DraftForm } from "@/components/draft-form";
import { CLOSED_MEETING_STATUSES } from "@/lib/request-meetings";
import { markRequestNoticesRead } from "@/components/requests/mark-notices-read";
import { argentinaDate } from "@/lib/schedule-list";

export const metadata = { title: "Pedidos · Entre equipos" };

const FOLDERS: [RequestFolder, string][] = [
  ["me-piden", "Me piden"],
  ["pedi", "Pedí yo"],
  ["resueltos", "Resueltos"],
];

export default async function Requests({
  searchParams,
}: {
  searchParams: Promise<{
    ok?: string;
    error?: string;
    respondidos?: string;
    ver?: string;
  }>;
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
  const folder = requestFolder(query) ?? defaultRequestFolder(rows.data);
  const inbox = requestsIn(rows.data, folder);
  // Opening the list is reading what it asks: the bell drops.
  await markRequestNoticesRead(
    a.client,
    inbox.map((r) => r.meetingId),
    folder === "pedi"
      ? []
      : folder === "me-piden"
        ? ["request_received"]
        : ["request_received", "request_answered"],
  );
  const count = (f: RequestFolder) => requestsIn(rows.data, f).length;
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
      <EntreEquiposHeader
        current="pedidos"
        state={tabs}
        action={
          canSend ? (
            <OpenSheetButton
              target="sheet-nuevo-pedido"
              className="button button-primary"
            >
              + Pedido
            </OpenSheetButton>
          ) : undefined
        }
      />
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
      <nav className="folder-pills" aria-label="Carpeta de pedidos">
        {FOLDERS.map(([key, label]) => (
          <Link
            key={key}
            href={`/pedidos?ver=${key}`}
            aria-current={folder === key ? "page" : undefined}
          >
            {label}
            {key !== "resueltos" && count(key) ? ` ${count(key)}` : ""}
          </Link>
        ))}
      </nav>
      <ul className="request-cards">
        {inbox.map((r) => (
          <li
            className="request-item"
            key={r.id}
            id={`pedido-${r.id}`}
            data-attention={asksMe(r) || undefined}
          >
            <div className="request-item-meta">
              <DateTile date={r.date} kind="weekday" />
              {r.state === "answered" ? (
                <StatusPill tone="ok" icon="check">
                  Resuelto
                </StatusPill>
              ) : folder === "me-piden" ? (
                <StatusPill tone="warn" icon="clock">
                  Esperando
                </StatusPill>
              ) : (
                <StatusPill tone="neutral" icon="clock">
                  Sin respuesta
                </StatusPill>
              )}
            </div>
            <span className="request-item-text">
              <small>
                {folder === "me-piden" ? "Para " : "A "}
                {r.to}
                {` · ${r.meetingTitle}`}
              </small>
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
            {asksMe(r) && (
              <form action={answerRequest} className="stack">
                <input type="hidden" name="requestId" value={r.id} />
                <label className="field">
                  Escribí tu respuesta
                  <textarea name="text" required rows={3} maxLength={2000} />
                </label>
                <SubmitButton>Responder</SubmitButton>
              </form>
            )}
          </li>
        ))}
      </ul>
      {!inbox.length && <EmptyState title="Nada por ahora" />}
      {canSend && (
        <SheetDialog id="nuevo-pedido" title="Nuevo pedido">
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
        </SheetDialog>
      )}
    </>
  );
}
