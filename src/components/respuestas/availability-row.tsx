import { respondAvailability } from "@/app/(interno)/disponibilidad/actions";
import { SubmitButton } from "@/components/submit-button";
import type { AvailabilityRequest } from "@/lib/availability/requests";
import { StatusPill } from "@/components/status-pill";
import { dateLabel, timeLabel } from "@/lib/date-label";
import { ARGENTINA_ZONE } from "@/lib/schedule-list";

/**
 * «¿Podés servir en esa fecha?» for one team's date: the same two answers as
 * the Disponibilidad tab, through the same action.
 */
export function AvailabilityRow({
  request: r,
}: {
  request: AvailabilityRequest;
}) {
  // Already answered (or an absence already loaded): read back, nothing to send.
  if (r.answer !== "pending" || r.auto_absence)
    return (
      <section className="panel" aria-label={`Disponibilidad ${r.team_name}`}>
        <ul className="member-list">
          <li className="home-assignment">
            <div>
              <strong>{dateLabel(r.date)}</strong>
              <p className="muted">
                {r.team_name}
                {r.role_name ? ` · como ${r.role_name}` : ""}
                {r.auto_absence
                  ? " · Por tu ausencia cargada"
                  : r.responded_at
                    ? ` · Respuesta guardada · ${timeLabel(r.responded_at, ARGENTINA_ZONE)}`
                    : ""}
              </p>
            </div>
            {r.answer === "can" && !r.auto_absence ? (
              <StatusPill tone="ok" icon="check">
                Disponible · todavía sin puesto
              </StatusPill>
            ) : (
              <StatusPill tone="bad" icon="alert">
                No disponible
              </StatusPill>
            )}
          </li>
        </ul>
      </section>
    );
  return (
    <section className="panel" aria-label={`Disponibilidad ${r.team_name}`}>
      <ul className="member-list">
        <li className="home-assignment">
          <div>
            <strong>¿Podés el {dateLabel(r.date)}?</strong>
            <p className="muted">
              {r.team_name}
              {r.role_name ? ` · como ${r.role_name}` : ""}
            </p>
          </div>
          <form action={respondAvailability}>
            <input type="hidden" name="teamId" value={r.team_id} />
            <input type="hidden" name="date" value={r.date} />
            <SubmitButton
              name="response"
              value="can"
              variant="outline"
              pendingText="Guardando…"
            >
              Disponible
            </SubmitButton>{" "}
            <SubmitButton
              name="response"
              value="cannot"
              variant="outline"
              pendingText="Guardando…"
            >
              No disponible
            </SubmitButton>
          </form>
        </li>
      </ul>
    </section>
  );
}
