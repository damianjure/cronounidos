import { SummaryBar } from "@/components/summary-bar";
import type { AdminFeedbackData } from "@/app/(interno)/feedback/admin/data";
import {
  feedbackLabels,
  feedbackCategory,
  feedbackTotals,
} from "@/lib/feedback/model";

// «A, B y C»: the names read as a sentence, not as a column of rows.
const names = new Intl.ListFormat("es", {
  style: "long",
  type: "conjunction",
});

export function AdminFeedbackResults({
  data: { rows, people, profiles },
  compact = false,
}: {
  data: AdminFeedbackData;
  /** Inside Cierre's own panel: no second card and one short sentence. */
  compact?: boolean;
}) {
  const totals = feedbackTotals(rows);
  const name = (row: AdminFeedbackData["rows"][number]) =>
    (row.personId && people.get(row.personId)) ||
    (row.userId && profiles.get(row.userId)) ||
    `Participante ${row.userId ?? row.personId ?? row.requestId}`;
  const pending = rows.filter((row) => !row.submittedAt);
  const answered = `${totals.submitted} respuesta${totals.submitted === 1 ? "" : "s"} de ${totals.requested} pedido${totals.requested === 1 ? "" : "s"}.`;
  return (
    <>
      {rows.length === 0 && compact ? (
        <details className="page-help">
          <summary>Cómo funciona</summary>
          <p className="muted">
            Los pedidos salen 10 minutos después del cierre.
          </p>
        </details>
      ) : rows.length === 0 ? (
        <section className="panel empty">
          <h3>Todavía no hay solicitudes para esta reunión.</h3>
        </section>
      ) : (
        <>
          {compact ? (
            <p className="notice">{answered}</p>
          ) : (
            <section className="ink-card" aria-label="Respuestas">
              <p className="ink-card-figure">
                {totals.submitted} de {totals.requested}
              </p>
              <SummaryBar part={totals.submitted} total={totals.requested} />
              <p>{answered}</p>
            </section>
          )}
          {totals.submitted > 0 && (
            <ul>
              {feedbackCategory.options.map((category) => (
                <li key={category}>
                  {feedbackLabels[category]}: {totals.categories[category]}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {compact ? (
        <>
          {pending.length < rows.length && (
            <ul className="member-list">
              {rows
                .filter((row) => row.submittedAt)
                .map((row) => (
                  <li key={row.requestId}>
                    <strong>{name(row)}</strong>
                    {row.category && ` · ${feedbackLabels[row.category]}`}
                    {row.comment && (
                      <p className="feedback-comment">{row.comment}</p>
                    )}
                  </li>
                ))}
            </ul>
          )}
          {pending.length > 0 && (
            <p>
              <span className="muted">Sin responder ({pending.length}):</span>{" "}
              {names.format(pending.map(name))}.
            </p>
          )}
        </>
      ) : (
        rows.map((row) => (
          <article key={row.requestId} className="panel feedback-card">
            <h3>{name(row)}</h3>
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
        ))
      )}
    </>
  );
}

export function CierreFeedback({ data }: { data: AdminFeedbackData }) {
  return (
    <section
      className="panel stack cierre-feedback"
      aria-labelledby="cierre-feedback"
    >
      <h2 id="cierre-feedback">Feedback del equipo</h2>
      <AdminFeedbackResults data={data} compact />
    </section>
  );
}
