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
 * (the data stays per day). `home` answers from Inicio and says it that way.
 */
export function AvailabilityDays({
  group,
  home = false,
}: {
  group: AvailabilityAskGroup;
  home?: boolean;
}) {
  const yes = home ? "Puedo" : "Disponible";
  const no = home ? "No puedo" : "No disponible";
  const when = (date: string) => {
    if (!home) return dateLabel(date);
    const short = shortDayLabel(date);
    return short.charAt(0).toLowerCase() + short.slice(1);
  };
  return (
    <>
      <h3>{group.team_name} te pregunta</h3>
      <p className="muted">
        {group.role_name ? `Como ${group.role_name}. ` : ""}
        Si hay un puesto libre para vos, queda confirmado.
      </p>
      <ul className="member-list">
        {group.days.map((day) => (
          <li key={day.date} className="home-assignment">
            <div>
              <strong>¿Podés el {when(day.date)}?</strong>
            </div>
            <form action={respondAvailability}>
              {home && <input type="hidden" name="volver" value="inicio" />}
              <input type="hidden" name="teamId" value={day.team_id} />
              <input type="hidden" name="date" value={day.date} />
              <SubmitButton
                name="response"
                value="can"
                variant="outline"
                pendingText="Guardando…"
              >
                {yes}
              </SubmitButton>{" "}
              <SubmitButton
                name="response"
                value="cannot"
                variant="outline"
                pendingText="Guardando…"
              >
                {no}
              </SubmitButton>
            </form>
          </li>
        ))}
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
  if (r.days && r.days.length > 1)
    return (
      <section className="panel" aria-label={`Disponibilidad ${r.team_name}`}>
        <AvailabilityDays group={{ ...r, days: r.days }} />
      </section>
    );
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
