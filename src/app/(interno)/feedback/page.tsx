import Link from "next/link";
import { dateTimeLabel } from "@/lib/date-label";
import { requireAccess } from "@/lib/auth";
import { FeedbackForm } from "@/components/feedback-form";
import { ownFeedbackRequests } from "@/lib/feedback/model";
export const metadata = { title: "Mi feedback" };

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
          <h1>Mi feedback</h1>
          <p className="muted">
            Cuando una reunión cierra, te llega una solicitud para contarnos
            cómo fue. Aparece a partir de diez minutos del cierre efectivo.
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
          Feedback enviado. El texto queda reservado a administradores.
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
        Solo administración puede leer las respuestas. Una vez enviada, no se
        puede editar y vas a ver el estado, no el comentario guardado.
      </p>
      {requests.length === 0 && (
        <section className="panel empty">
          <h2>No tenés solicitudes de feedback</h2>
          <p className="muted">
            No hace falta mantener esta página abierta: los avisos se generan
            desde el servidor.
          </p>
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
              <p className="muted">No podés ver ni editar lo que escribiste.</p>
            </>
          ) : (
            <FeedbackForm requestId={request.id} />
          )}
        </section>
      ))}
    </>
  );
}
