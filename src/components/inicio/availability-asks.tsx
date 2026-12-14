import Link from "next/link";
import { respondAvailability } from "@/app/(interno)/disponibilidad/actions";
import { SubmitButton } from "@/components/submit-button";
import type { AvailabilityRequest } from "@/lib/availability/requests";
import { shortDayLabel } from "@/lib/home-emphasis";

const SHOWN = 3;

/** «¿Podés el dom 27/12?», answered without leaving Inicio (board O). */
export function AvailabilityAsks({
  requests,
}: {
  requests: AvailabilityRequest[];
}) {
  return (
    <>
      {requests.slice(0, SHOWN).map((r) => {
        const day = shortDayLabel(r.date);
        const key = `${r.team_id}-${r.date}`;
        return (
          <section key={key} className="inicio-group" aria-labelledby={key}>
            <h2 id={key} className="inicio-group-title">
              {r.team_name} te pregunta
            </h2>
            <div className="panel inicio-ask">
              <h3>¿Podés el {day.charAt(0).toLowerCase() + day.slice(1)}?</h3>
              <p className="muted">
                {r.role_name ? `Como ${r.role_name}. ` : ""}
                Si hay un puesto libre para vos, queda confirmado.
              </p>
              <form action={respondAvailability} className="inicio-ask-actions">
                <input type="hidden" name="volver" value="inicio" />
                <input type="hidden" name="teamId" value={r.team_id} />
                <input type="hidden" name="date" value={r.date} />
                <SubmitButton
                  name="response"
                  value="can"
                  variant="outline"
                  pendingText="Guardando…"
                >
                  Puedo
                </SubmitButton>
                <SubmitButton
                  name="response"
                  value="cannot"
                  variant="outline"
                  pendingText="Guardando…"
                >
                  No puedo
                </SubmitButton>
              </form>
            </div>
          </section>
        );
      })}
      {requests.length > SHOWN && (
        <p className="list-action">
          <Link
            className="button button-outline"
            href="/respuestas?tab=disponibilidad"
          >
            Ver las {requests.length} consultas
          </Link>
        </p>
      )}
    </>
  );
}
