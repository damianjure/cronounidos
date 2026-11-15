import Link from "next/link";
import { dateTimeLabel } from "@/lib/date-label";
import { requireAccess } from "@/lib/auth";
import { FeedbackForm } from "@/components/feedback-form";
import {
  feedbackLabels,
  mentionOptions,
  mentionedFeedbackRows,
  ownFeedbackRequests,
} from "@/lib/feedback/model";
export const metadata = { title: "Feedback" };

export default async function Feedback({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  const result = await access.client.rpc("my_feedback_requests", {
    p_org: access.orgId,
  });
  if (result.error)
    throw new Error("No se pudieron consultar tus solicitudes de feedback.");
  // Unanswered requests first; the sort is stable, so the server order holds inside each group.
  const requests = ownFeedbackRequests
    .parse(result.data)
    .sort(
      (a, b) => Number(a.submittedAt !== null) - Number(b.submittedAt !== null),
    );
  // R-20: each open request offers only the teams that worked in its own
  // meeting. A failed read leaves that form without mentions (never blocks it).
  const teamsByRequest = new Map(
    await Promise.all(
      requests
        .filter((r) => !r.submittedAt)
        .map(async (r) => {
          const read = await access.client.rpc(
            "feedback_request_mention_options",
            { p_request: r.id },
          );
          const parsed = mentionOptions.safeParse(read.data);
          return [
            r.id,
            parsed.success && !read.error ? parsed.data : [],
          ] as const;
        }),
    ),
  );
  const mentionedResult = await access.client.rpc("my_mentioned_feedback", {
    p_org: access.orgId,
  });
  const mentioned = mentionedFeedbackRows.safeParse(mentionedResult.data);
  const admin = await access.client.rpc("has_permission", {
    p_org: access.orgId,
    p_permission: "administer",
    p_team: null,
  });
  if (admin.error)
    throw new Error("No se pudieron verificar los permisos de feedback.");
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Feedback</h1>
          <p className="muted">
            Las solicitudes aparecen a partir de diez minutos después del cierre
            de una reunión.
          </p>
        </div>
        {admin.data && (
          <Link className="touch-link" href="/feedback/admin">
            Panel de feedback
          </Link>
        )}
      </div>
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
      <p className="notice">
        Tu respuesta la leen administración y vos; si mencionás con @, también
        las personas mencionadas. Una vez enviada no se puede editar, pero la
        podés volver a leer acá.
      </p>
      {requests.length === 0 && (
        <section className="panel empty">
          <h2>Todavía no tenés solicitudes de feedback.</h2>
          <p className="muted">
            No hace falta mantener esta página abierta: los avisos se generan
            desde el servidor.
          </p>
        </section>
      )}
      {mentioned.success && mentioned.data.length > 0 && (
        <section className="panel" aria-labelledby="mentioned">
          <h2 id="mentioned">Feedback donde te mencionaron</h2>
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
      {requests.map((request) => (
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
          {request.submittedAt ? (
            <>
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
            </>
          ) : (
            <FeedbackForm
              requestId={request.id}
              teams={teamsByRequest.get(request.id) ?? []}
            />
          )}
        </section>
      ))}
    </>
  );
}
