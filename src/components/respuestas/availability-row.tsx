import { respondAvailability } from "@/app/(interno)/disponibilidad/actions";
import { SubmitButton } from "@/components/submit-button";
import type {
  AvailabilityAskGroup,
  AvailabilityRequest,
} from "@/lib/availability/requests";
import { StatusPill } from "@/components/status-pill";
import { dateLabel, timeLabel } from "@/lib/date-label";
import { shortDayLabel } from "@/lib/home-emphasis";
import { ARGENTINA_ZONE } from "@/lib/schedule-list";

/**
 * One team's question with a row per pending day, each with its own answer
 * (the data stays per day). `home` answers from Inicio with the whole
 * question per row; Bandeja draws one compact row per date.
 */
export function AvailabilityDays({
  group,
  home = false,
}: {
  group: AvailabilityAskGroup;
  home?: boolean;
}) {
  return (
    <>
      <h3>{group.team_name} te pregunta</h3>
      <p className="muted">
        {group.role_name ? `Como ${group.role_name}. ` : ""}
        Si hay un puesto libre para vos, queda confirmado.
      </p>
      <ul className={home ? "member-list" : "ask-days"}>
        {group.days.map((day) => {
          const short = shortDayLabel(day.date);
          return (
            <li key={day.date} className={home ? "home-assignment" : undefined}>
              {home ? (
                <div>
                  <strong>
                    ¿Podés el {short.charAt(0).toLowerCase() + short.slice(1)}?
                  </strong>
                </div>
              ) : (
                <span>{short}</span>
              )}
              <form action={respondAvailability}>
                {home && <input type="hidden" name="volver" value="inicio" />}
                <input type="hidden" name="teamId" value={day.team_id} />
                <input type="hidden" name="date" value={day.date} />
                <SubmitButton
                  name="response"
                  value="can"
                  variant="outline"
                  pendingText="Guardando…"
                  aria-label={home ? undefined : `Puedo el ${short}`}
                >
                  Puedo
                </SubmitButton>{" "}
                <SubmitButton
                  name="response"
                  value="cannot"
                  variant="outline"
                  pendingText="Guardando…"
                  aria-label={home ? undefined : `No puedo el ${short}`}
                >
                  No puedo
                </SubmitButton>
              </form>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/**
 * «¿Podés servir en esa fecha?» for one team's date: the same two answers as
 * the Disponibilidad tab, through the same action. A team with several days
 * waiting comes as one card (`days`).
 */
export function AvailabilityRow({
  request: r,
}: {
  request: AvailabilityRequest & { days?: AvailabilityRequest[] };
}) {
  const days = r.days?.length ? r.days : [r];
  // Already answered (or an absence already loaded): read back, nothing to send.
  if (days.length === 1 && (r.answer !== "pending" || r.auto_absence))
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
      <AvailabilityDays group={{ ...r, days }} />
    </section>
  );
}
