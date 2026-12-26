"use client";
// After «Sigue»: what is still to come, apart and lighter.
import { minutesLabel } from "@/lib/live/model";
import { freeTimeLabel } from "@/lib/agenda/model";
import type { LiveView } from "./live-view";

export function LiveAfter({ view }: { view: LiveView }) {
  const { after, focus, clock } = view;
  return (
    <>
      {after.length > 0 && (
        <details className="live-after-list" aria-label="Después">
          <summary>
            Después · {after.length}{" "}
            {after.length === 1 ? "actividad" : "actividades"}
          </summary>
          <ol>
            {after.map((b) => (
              <li key={b.id}>
                <time>{clock(b.estimatedStart)}</time>
                <span>
                  {b.kind === "free" ? freeTimeLabel(b.name) : b.name}
                  <small> · {minutesLabel(b.durationSeconds)}</small>
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}
      {focus.last && (
        <section className="panel live-card live-after" aria-label="Después">
          <h2>Después: cierre de la reunión</h2>
          <p className="muted">
            Al finalizar esta actividad, cerrá la reunión desde «Más acciones».
          </p>
        </section>
      )}
    </>
  );
}
