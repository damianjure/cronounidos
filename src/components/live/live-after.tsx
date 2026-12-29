"use client";
// After «Sigue»: what is still to come, one line each; a tap opens who is in it,
// its parts and its notes.
import { useActivityTone } from "@/components/activity-capsule";
import { LiveNotes } from "@/components/live/live-notes";
import { blockPeople, minutesLabel } from "@/lib/live/model";
import { freeTimeLabel, guestLabel } from "@/lib/agenda/model";
import type { LiveView } from "./live-view";

/** Who takes part, the parts and the notes of an activity still to come. */
function AfterDetail({ block }: { block: LiveView["after"][number] }) {
  const people = [
    ...block.guests.map(guestLabel),
    ...blockPeople(block).map(
      (p) => `${p.name ?? "Persona asignada"}${p.role ? ` · ${p.role}` : ""}`,
    ),
  ];
  return (
    <div className="live-line-detail">
      {people.length > 0 ? (
        <ul>
          {people.map((person, i) => (
            <li key={i}>{person}</li>
          ))}
        </ul>
      ) : (
        block.kind !== "free" && <p>Sin responsables asignados.</p>
      )}
      {block.parts.length > 0 && (
        <ol aria-label="Partes">
          {block.parts.map((part) => (
            <li key={part.id}>
              {part.title} · {minutesLabel(part.durationSeconds)}
              {part.personName ? ` · ${part.personName}` : ""}
            </li>
          ))}
        </ol>
      )}
      <LiveNotes block={block} />
    </div>
  );
}

export function LiveAfter({ view }: { view: LiveView }) {
  const { after, focus, clock } = view;
  const tone = useActivityTone();
  return (
    <>
      {after.length > 0 && (
        <section className="live-after-list" aria-label="Después">
          <h2 className="visually-hidden">
            Después · {after.length}{" "}
            {after.length === 1 ? "actividad" : "actividades"}
          </h2>
          {after.map((b) => (
            <details
              key={b.id}
              className="live-band live-line"
              data-team={tone({
                name: b.name,
                free: b.kind === "free",
                teams: b.people.map((p) => p.team),
              })}
            >
              <summary>
                <time>{clock(b.estimatedStart)}</time>
                <strong>
                  {b.kind === "free" ? freeTimeLabel(b.name) : b.name}
                </strong>
                <span>{minutesLabel(b.durationSeconds)}</span>
              </summary>
              <AfterDetail block={b} />
            </details>
          ))}
        </section>
      )}
      {focus.last && (
        <section className="live-band live-after" aria-label="Después">
          <h2>Después: cierre de la reunión</h2>
          <p className="muted">
            Al finalizar esta actividad, cerrá la reunión desde «Más acciones».
          </p>
        </section>
      )}
    </>
  );
}
