import Link from "next/link";
import { dateTimeLabel } from "@/lib/date-label";
import { requireAccess } from "@/lib/auth";
import { FeedbackForm } from "@/components/feedback-form";
import { RetryNotice } from "@/components/retry-notice";
import {
  feedbackLabels,
  mentionOptions,
  mentionedFeedbackRows,
  ownFeedbackRequests,
} from "@/lib/feedback/model";
import { permissionRpc } from "@/lib/permission-rpc";

type ApprovedAccess = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;

/**
 * The «Feedback» tab of «Respuestas»: open requests with their form first,
 * then what was already sent and where the person was mentioned.
 */
export async function FeedbackView({
  access,
  query,
}: {
  access: ApprovedAccess;
  query: { ok?: string; error?: string };
}) {
  const result = await access.client.rpc("my_feedback_requests", {
    p_org: access.orgId,
  });
  const read = ownFeedbackRequests.safeParse(result.data);
  // Said inside the tab, so the header and the other tabs stay usable.
  if (result.error || !read.success)
    return (
      <p role="alert" className="notice error">
        No pudimos cargar tu feedback. Volvé a intentar.
      </p>
    );
  // Unanswered requests first; the sort is stable, so the server order holds inside each group.
  const requests = read.data.sort(
    (a, b) => Number(a.submittedAt !== null) - Number(b.submittedAt !== null),
  );
  const open = requests.filter((r) => !r.submittedAt);
  const sent = requests.filter((r) => r.submittedAt);
  // R-20: each open request offers only the teams that worked in its own
  // meeting.
  const teamsByRequest = new Map(
    await Promise.all(
      open.map(async (r) => {
        const read = await access.client.rpc(
          "feedback_request_mention_options",
          { p_request: r.id },
        );
        const parsed = mentionOptions.safeParse(read.data);
        // F17: null = the read failed, said next to the form (never blocks it).
        return [
          r.id,
          parsed.success && !read.error ? parsed.data : null,
        ] as const;
      }),
    ),
  );
  const mentionedResult = await access.client.rpc("my_mentioned_feedback", {
    p_org: access.orgId,
  });
  const mentioned = mentionedFeedbackRows.safeParse(mentionedResult.data);
  const mentionedFailed = Boolean(mentionedResult.error) || !mentioned.success;
  const admin = await permissionRpc(access.client, "has_permission", {
    p_org: access.orgId,
    p_permission: "administer",
    p_team: null,
  });
  return (
    <>
      {!admin.error && admin.data && (
        <p className="page-action">
          <Link className="button button-outline" href="/feedback/admin">
            Panel de feedback
          </Link>
        </p>
      )}
      {query.ok && (
        <p role="status" className="notice">
          Feedback enviado. Lo leen administración y vos.
        </p>
      )}
      {query.error && (
        <p role="alert" className="notice error">
          {query.error === "datos"
            ? "Elegí una categoría y un comentario de hasta 500 caracteres."
            : "No se pudo enviar. Revisá tu conexión, permisos y si la solicitud ya fue respondida."}
        </p>
      )}
      {open.length === 0 && (
        <section className="panel empty">
          <h2>Estás al día</h2>
          <p className="muted">Nada para responder.</p>
        </section>
      )}
      {open.map((request) => (
        <section
          key={request.id}
          className="panel feedback-card"
          aria-label={`Feedback de ${request.title}`}
        >
          <h2>{request.title}</h2>
          <p className="muted">
            Disponible desde{" "}
            {dateTimeLabel(request.dueAt, "America/Argentina/Buenos_Aires")}
          </p>
          {teamsByRequest.get(request.id) === null && (
            <RetryNotice text="No pudimos cargar los equipos para avisar." />
          )}
          <FeedbackForm
            requestId={request.id}
            teams={teamsByRequest.get(request.id) ?? []}
          />
          <p className="muted">
            Lo leen administración y vos; si avisás a un equipo o a su
            responsable, también ellos. Una vez enviada no se puede editar, pero
            la podés volver a leer acá.
          </p>
        </section>
      ))}
      {sent.length > 0 && (
        <section aria-labelledby="sent-title">
          <h2 id="sent-title">Enviadas</h2>
          {sent.map((request) => (
            <section
              key={request.id}
              className="panel feedback-card"
              aria-label={`Feedback de ${request.title}`}
            >
              <h3>{request.title}</h3>
              <p role="status">Respuesta enviada</p>
              {request.category && (
                <p className="muted">
                  {feedbackLabels[
                    request.category as keyof typeof feedbackLabels
                  ] ?? request.category}
                </p>
              )}
              {request.comment ? (
                <blockquote className="feedback-own">
                  {request.comment}
                </blockquote>
              ) : (
                <p className="muted">Sin comentario.</p>
              )}
              <p className="muted">No se puede editar.</p>
            </section>
          ))}
        </section>
      )}
      {mentionedFailed && (
        <section className="panel" aria-labelledby="mentioned">
          <h2 id="mentioned">Te mencionaron</h2>
          <RetryNotice text="No pudimos cargar dónde te mencionaron." />
        </section>
      )}
      {!mentionedFailed && mentioned.success && mentioned.data.length > 0 && (
        <section className="panel" aria-labelledby="mentioned">
          <h2 id="mentioned">Te mencionaron</h2>
          <ul className="stack" style={{ listStyle: "none", padding: 0 }}>
            {mentioned.data.map((f) => (
              <li key={f.requestId}>
                <strong>{f.title}</strong> · {feedbackLabels[f.category]} ·{" "}
                {f.author}
                {f.comment && <p>{f.comment}</p>}
                <p className="muted">
                  {f.via === "responsible"
                    ? "Te mencionaron como Responsable."
                    : "Mencionaron a tu equipo y trabajaste en esa reunión."}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
