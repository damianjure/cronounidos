import Link from "next/link";
import { StatusPill } from "@/components/status-pill";
import {
  bigDuration,
  overLabel,
  planLabel,
  type MeetingRecap as Recap,
} from "@/lib/live/recap";

export type PendingNote = { id: string; body: string; teams: string[] };

const NOTE_LIMIT = 5;
const clip = (text: string, max = 110) =>
  text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;

/**
 * Cierre de la reunión (Fase 6, pantalla 7, Mezcla): un resumen tipo «recap».
 * El titular es el tiempo real contra el plan; después cuántas actividades se
 * hicieron y cuánta gente sirvió, lo que se pasó de tiempo y las notas que
 * quedaron abiertas «para el próximo domingo».
 */
export function MeetingRecap({
  heading,
  recap,
  notes,
}: {
  heading: string;
  recap: Recap;
  notes: PendingNote[];
}) {
  // En vivo never used: the real time reads «0 min», so the plan leads instead.
  const unused = Math.round(recap.realSeconds / 60) === 0;
  return (
    <div className="meeting-recap">
      <section className="recap-hero" aria-label="Duración real">
        <p>{heading}</p>
        {unused ? (
          <>
            <strong>{planLabel(recap.planSeconds)}</strong>
            <p>planeado · En vivo no se usó</p>
          </>
        ) : (
          <>
            <strong>{bigDuration(recap.realSeconds)}</strong>
            <p>duración real · plan {planLabel(recap.planSeconds)}</p>
          </>
        )}
      </section>
      <dl className="recap-stats">
        <div>
          <dt>Actividades</dt>
          <dd>
            {recap.activities.done}/{recap.activities.total}
          </dd>
        </div>
        {recap.people > 0 && (
          <div>
            <dt>Servidores</dt>
            <dd>{recap.people}</dd>
          </div>
        )}
      </dl>
      {recap.overruns.length > 0 && (
        <section aria-labelledby="recap-over">
          <h2 id="recap-over">Se pasó de tiempo</h2>
          <ul className="recap-list">
            {recap.overruns.map((o) => (
              <li key={o.id} className="panel">
                <div className="recap-row">
                  <strong>{o.name}</strong>
                  <StatusPill tone="warn" icon="clock">
                    {overLabel(o.overSeconds)}
                  </StatusPill>
                </div>
                <p className="muted">
                  plan {planLabel(o.planSeconds)} · real{" "}
                  {planLabel(o.realSeconds)}
                </p>
                <div className="recap-bar" aria-hidden="true">
                  <span
                    style={{
                      width: `${(o.planSeconds / o.realSeconds) * 100}%`,
                    }}
                  />
                  <span
                    data-over
                    style={{
                      width: `${(o.overSeconds / o.realSeconds) * 100}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {notes.length > 0 && (
        <section aria-labelledby="recap-next">
          <h2 id="recap-next">Para la próxima reunión</h2>
          <ul className="recap-list recap-notes panel">
            {notes.slice(0, NOTE_LIMIT).map((n) => (
              <li key={n.id}>
                <strong>{clip(n.body)}</strong>
                {n.teams.length > 0 && (
                  <small className="muted">Nota de {n.teams.join(", ")}</small>
                )}
              </li>
            ))}
          </ul>
          {notes.length > NOTE_LIMIT && (
            <p className="muted">
              y {notes.length - NOTE_LIMIT} más en{" "}
              <Link href="/bandeja?tab=leer">Bandeja</Link>
            </p>
          )}
        </section>
      )}
    </div>
  );
}
