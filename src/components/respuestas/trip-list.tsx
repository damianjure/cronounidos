import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { removeUnavailability } from "@/app/(interno)/disponibilidad/actions";
import { rangeLabel } from "@/lib/availability/model";

/** «Vacaciones y viajes»: the loaded ranges, each one removable. */
export function TripList({
  trips,
  personId,
  mine,
  embedded,
}: {
  trips: {
    id: string;
    starts_on: string;
    ends_on: string;
    note: string | null;
  }[];
  personId: string;
  mine: boolean;
  /** Inside Mi servicio: saving comes back there. */
  embedded: boolean;
}) {
  if (!trips.length) return null;
  return (
    <section className="panel" aria-labelledby="days-title">
      <h2 id="days-title">Vacaciones y viajes</h2>
      <ul className="member-list">
        {trips.map((row) => {
          const label = rangeLabel(row.starts_on, row.ends_on);
          return (
            <li key={row.id} className="home-assignment">
              <div>
                <strong id={`dias-${row.id}`}>{label}</strong>
                {row.note && <p className="muted">{row.note}</p>}
              </div>
              <ConfirmForm
                action={removeUnavailability}
                confirm={{
                  title: `¿Quitar ${label}?`,
                  description: mine
                    ? "Quien arma la reunión ya no va a ver que no podés."
                    : "Quien arma la reunión ya no va a ver que no puede.",
                  confirmLabel: "Quitar",
                }}
              >
                <input type="hidden" name="id" value={row.id} />
                <input type="hidden" name="personId" value={personId} />
                {embedded && (
                  <input type="hidden" name="volver" value="mi-servicio" />
                )}
                <SubmitButton
                  variant="outline"
                  pendingText="Quitando…"
                  aria-label={`Quitar ${label}`}
                >
                  Quitar
                </SubmitButton>
              </ConfirmForm>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
