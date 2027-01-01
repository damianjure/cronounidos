import Link from "next/link";
import {
  liveReplacementLabel,
  type LiveReplacementSummary,
} from "@/lib/live/replacements";

export function LiveReplacements({
  meetingId,
  replacements,
  stale,
  canManageNow,
}: {
  meetingId: string;
  replacements: LiveReplacementSummary[];
  stale: boolean;
  canManageNow: boolean;
}) {
  if (!replacements.length && !canManageNow && !stale) return null;
  return (
    <section className="panel live-card mb-4" aria-label="Reemplazos">
      <h2>Reemplazos</h2>
      {stale && (
        <p className="notice" role="status">
          {replacements.length
            ? "No se pudieron actualizar los reemplazos. Ves la última lista disponible."
            : "No se pudieron consultar los reemplazos."}
        </p>
      )}
      {replacements.length > 0 && (
        <ul className="member-list" aria-live="polite">
          {replacements.map(
            ({ positionId, team, position, status, manual }) => (
              <li key={positionId}>
                <strong>
                  {team} · {position}
                </strong>
                <p>
                  <span
                    className="pill"
                    data-tone={
                      status === "needed"
                        ? "alert"
                        : status === "proposed"
                          ? "pending"
                          : "success"
                    }
                  >
                    {liveReplacementLabel(status, manual)}
                  </span>
                </p>
              </li>
            ),
          )}
        </ul>
      )}
      {canManageNow && (!stale || replacements.length > 0) && (
        <Link
          className="button button-outline mt-3"
          href={`/cronograma/${meetingId}/personas?reemplazos=1#reemplazos`}
        >
          {replacements.length ? "Gestionar en Personas" : "Pedir reemplazo"}
        </Link>
      )}
    </section>
  );
}
