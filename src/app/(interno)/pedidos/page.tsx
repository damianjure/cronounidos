import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { dateLabel } from "@/lib/date-label";
import { errorText } from "@/lib/music/errors";
import { requestList } from "@/lib/music/repertoire";
import { answerRequest, sendRequest } from "./actions";
import { EmptyState } from "@/components/empty-state";

export default async function Requests({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const query = await searchParams;
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const today = new Date().toISOString().slice(0, 10);
  const [list, meetings, teams, pastors] = await Promise.all([
    a.client.rpc("list_requests"),
    a.client
      .from("meetings")
      .select("id,title,date")
      .gte("date", today)
      .neq("status", "cancelled")
      .order("date")
      .limit(12),
    a.client.from("teams").select("id,name").eq("active", true).order("name"),
    a.client.rpc("pastor_recipients", { p_org: a.orgId }),
  ]);
  const rows = requestList.safeParse(list.data);
  if (list.error || !rows.success)
    throw new Error("No se pudieron cargar los pedidos.");
  // pastor_recipients refuses non-senders: that doubles as the «can send» check.
  const canSend = !pastors.error;
  const pastorRows = (pastors.data ?? []) as {
    user_id: string;
    name: string;
  }[];
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Pedidos</h1>
          <p className="muted">
            Un pedido tiene una reunión, un destinatario y una respuesta. La
            primera respuesta lo cierra.
          </p>
        </div>
      </div>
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
      {canSend && (
        <form action={sendRequest} className="panel stack">
          <h2>Nuevo pedido</h2>
          <label className="field">
            Reunión
            <select name="meetingId" required>
              {(meetings.data ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} · {dateLabel(m.date)}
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
        </form>
      )}
      <ul className="member-list">
        {rows.data.map((r) => (
          <li className="panel" key={r.id}>
            <h2>{r.body}</h2>
            <p className="muted">
              {r.meetingTitle} · {dateLabel(r.date)} · de{" "}
              {r.sender ?? "Producción"} para {r.to} ·{" "}
              {r.state === "pending"
                ? "Pendiente"
                : `Respondido por ${r.answeredBy ?? "el área"}`}
            </p>
            {r.answer && <p>{r.answer}</p>}
            {r.canAnswer && (
              <form action={answerRequest} className="stack">
                <input type="hidden" name="requestId" value={r.id} />
                <label className="field">
                  Respuesta
                  <textarea name="text" required rows={2} maxLength={2000} />
                </label>
                <SubmitButton variant="outline">Responder</SubmitButton>
              </form>
            )}
          </li>
        ))}
      </ul>
      {!rows.data.length && (
        <EmptyState
          title="No hay pedidos por ahora"
          hint="Cuando llegue uno, lo vas a ver acá."
        />
      )}
    </>
  );
}
