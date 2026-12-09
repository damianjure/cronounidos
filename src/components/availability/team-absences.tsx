import { dateLabel, shortDateLabel } from "@/lib/date-label";
import type { PersonAbsences } from "@/lib/availability/absences";

/**
 * Días que cada persona del equipo marcó «no puedo» (ausencias cargadas), a la
 * vista de entrada: no hace falta consultar la fecha para verlos. Sin
 * ausencias por delante no muestra nada.
 */
export function TeamAbsences({ people }: { people: PersonAbsences[] }) {
  if (people.length === 0) return null;
  const range = (r: { from: string; to: string }) =>
    r.from === r.to
      ? dateLabel(r.from)
      : `${shortDateLabel(r.from)} al ${shortDateLabel(r.to)}`;
  return (
    <section className="panel" aria-labelledby="absences-title">
      <h2 id="absences-title">Marcaron «no puedo»</h2>
      <ul className="member-list">
        {people.map((p) => (
          <li key={p.personId} className="home-assignment">
            <div>
              <strong>{p.name}</strong>
              <p>
                {p.ranges.map((r) => (
                  <span
                    key={`${r.from}|${r.to}`}
                    className="pill"
                    data-tone="alert"
                  >
                    No disponible · {range(r)}
                  </span>
                ))}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
