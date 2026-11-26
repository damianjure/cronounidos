import type { AdminFeedbackData } from "@/app/(interno)/feedback/admin/data";
import {
  feedbackLabels,
  feedbackCategory,
  feedbackTotals,
} from "@/lib/feedback/model";

export function AdminFeedbackResults({
  data: { rows, people, profiles },
}: {
  data: AdminFeedbackData;
}) {
  const totals = feedbackTotals(rows);
  return (
    <>
      {rows.length === 0 ? (
        <section className="panel empty">
          <h3>Todavía no hay solicitudes para esta reunión.</h3>
          <p className="muted">
            Las solicitudes se generan a partir de diez minutos después del
            cierre de la reunión.
          </p>
        </section>
      ) : (
        <>
          <p className="notice">
            {totals.submitted} respuesta{totals.submitted === 1 ? "" : "s"} de{" "}
            {totals.requested} solicitud{totals.requested === 1 ? "" : "es"}.
            Las solicitudes se generan a partir de diez minutos del cierre
            efectivo.
          </p>
          <ul>
            {feedbackCategory.options.map((category) => (
              <li key={category}>
                {feedbackLabels[category]}: {totals.categories[category]}
              </li>
            ))}
          </ul>
        </>
      )}
      {rows.map((row) => (
        <article key={row.requestId} className="panel feedback-card">
          <h3>
            {(row.personId && people.get(row.personId)) ||
              (row.userId && profiles.get(row.userId)) ||
              `Participante ${row.userId ?? row.personId ?? row.requestId}`}
          </h3>
          <p className="muted">
            {row.userId ? "Cuenta vinculada" : "Sin cuenta vinculada"} ·{" "}
            {row.submittedAt ? "Respuesta recibida" : "Pendiente"}
          </p>
          {row.category && (
            <p>
              <strong>{feedbackLabels[row.category]}</strong>
            </p>
          )}
          {row.comment && <p className="feedback-comment">{row.comment}</p>}
        </article>
      ))}
    </>
  );
}

export function CierreFeedback({ data }: { data: AdminFeedbackData }) {
  return (
    <section className="panel stack" aria-labelledby="cierre-feedback">
      <h2 id="cierre-feedback">Feedback del equipo</h2>
      <p className="muted">Respuestas identificadas.</p>
      <AdminFeedbackResults data={data} />
    </section>
  );
}
