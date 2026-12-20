import { respondAvailability } from "@/app/(interno)/disponibilidad/actions";
import { SubmitButton } from "@/components/submit-button";
import type { AvailabilityRequest } from "@/lib/availability/requests";
import { dateLabel } from "@/lib/date-label";

/**
 * «¿Podés servir en esa fecha?» for one team's date: the same two answers as
 * the Disponibilidad tab, through the same action.
 */
export function AvailabilityRow({
  request: r,
}: {
  request: AvailabilityRequest;
}) {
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
