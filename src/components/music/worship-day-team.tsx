"use client";
import { useId, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { saveWorshipTeam } from "@/app/(interno)/repertorio/[id]/actions";
import {
  TEAM_LATER_HINT,
  teamOfDay,
  type WorshipDay,
  type WorshipPerson,
} from "@/lib/music/worship";

/**
 * Alabanza (S4) · primer paso de la carga en Música: el equipo de alabanza del
 * día y quién lidera. Es opcional, no se vuelve a preguntar y no frena nada: sin
 * nadie elegido se cargan igual las canciones y las voces. Solo Música lo ve.
 */
export function WorshipDayTeam({
  meetingId,
  day,
  editable,
}: {
  meetingId: string;
  day: WorshipDay;
  editable: boolean;
}) {
  const current = teamOfDay(day);
  const [selected, setSelected] = useState<string[]>(current.people);
  const [leader, setLeader] = useState<string>(current.leader ?? "");
  const person = (id: string): WorshipPerson | undefined =>
    day.candidates.find((candidate) => candidate.personId === id) ??
    day.team.find((member) => member.personId === id);
  const nameOf = (id: string) => person(id)?.name ?? "Integrante de Música";
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const plain = (text: string) =>
    text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  // Quien lidera se escribe y se elige entre todo el equipo de Música: si no
  // estaba marcado, se suma solo.
  // Coincide por el inicio de cualquier palabra del nombre: «ga» encuentra a
  // Gabriela, no a Quiroga.
  const words = plain(query.trim()).split(/\s+/).filter(Boolean);
  const matches = day.candidates
    .filter((candidate) => {
      const parts = plain(candidate.name ?? "Integrante de Música").split(
        /\s+/,
      );
      return words.every((word) => parts.some((part) => part.startsWith(word)));
    })
    .slice(0, 6);
  const pickLeader = (id: string) => {
    setSelected((before) => (before.includes(id) ? before : [...before, id]));
    setLeader(id);
    setQuery("");
    setActive(0);
  };
  const toggle = (id: string) =>
    setSelected((before) => {
      if (before.includes(id)) {
        if (leader === id) setLeader("");
        return before.filter((each) => each !== id);
      }
      return [...before, id];
    });
  const leaderName = current.leader ? nameOf(current.leader) : null;

  if (!editable)
    return (
      <section className="panel" data-worship-team="true">
        <h2>Equipo del día</h2>
        {current.people.length ? (
          <p className="muted">
            {current.people.map((id) => nameOf(id)).join(" · ")}
            {leaderName ? ` · Lidera ${leaderName}` : ""}
          </p>
        ) : (
          <p className="muted">El equipo del día todavía no está elegido.</p>
        )}
      </section>
    );

  const summary = selected.length
    ? `${selected.length} ${selected.length === 1 ? "persona" : "personas"}${
        leader ? ` · Lidera ${nameOf(leader)}` : " · Sin líder marcado"
      }`
    : "Todavía no elegiste a nadie.";
  return (
    <section className="panel" data-worship-team="true">
      <h2>Equipo del día</h2>
      <p className="muted" aria-live="polite">
        {summary}
      </p>
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <p className="muted">{TEAM_LATER_HINT}</p>
      </details>
      {day.candidates.length === 0 ? (
        <p className="muted">
          No hay integrantes en el equipo de Música: cuando los haya, aparecen
          acá para elegirlos.
        </p>
      ) : (
        <form action={saveWorshipTeam} className="stack">
          <input type="hidden" name="meetingId" value={meetingId} />
          {selected.map((id) => (
            <input key={id} type="hidden" name="person" value={id} />
          ))}
          <input type="hidden" name="leader" value={leader} />
          <fieldset className="team-fieldset">
            <legend className="muted">Quiénes van a estar ese día</legend>
            <div className="team-pills">
              {day.candidates.map((candidate) => {
                const on = selected.includes(candidate.personId);
                const lead = candidate.personId === leader;
                return (
                  <button
                    key={candidate.personId}
                    type="button"
                    className="team-pill"
                    aria-pressed={on}
                    onClick={() => toggle(candidate.personId)}
                  >
                    {on ? <span aria-hidden="true">✓</span> : null}
                    {candidate.name ?? "Integrante de Música"}
                    {lead ? (
                      <>
                        <span aria-hidden="true">★</span>
                        <span className="sr-only"> · Lidera</span>
                      </>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="field">
            <label htmlFor={`${listId}-leader`}>Quién lidera</label>
            {leader ? (
              <div className="team-leader">
                <strong>{nameOf(leader)}</strong>
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => setLeader("")}
                >
                  Cambiar
                </button>
              </div>
            ) : (
              <>
                <input
                  id={`${listId}-leader`}
                  type="text"
                  role="combobox"
                  aria-expanded={query.trim().length > 0}
                  aria-controls={listId}
                  aria-autocomplete="list"
                  autoComplete="off"
                  placeholder="Escribí un nombre"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setActive(0);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      setActive((n) => Math.min(n + 1, matches.length - 1));
                    } else if (event.key === "ArrowUp") {
                      event.preventDefault();
                      setActive((n) => Math.max(n - 1, 0));
                    } else if (event.key === "Enter" && query.trim()) {
                      event.preventDefault();
                      const pick = matches[active] ?? matches[0];
                      if (pick) pickLeader(pick.personId);
                    } else if (event.key === "Escape") {
                      setQuery("");
                    }
                  }}
                />
                {query.trim() ? (
                  <ul id={listId} role="listbox" className="team-suggest">
                    {matches.length ? (
                      matches.map((candidate, index) => (
                        <li
                          key={candidate.personId}
                          role="option"
                          aria-selected={index === active}
                        >
                          <button
                            type="button"
                            onClick={() => pickLeader(candidate.personId)}
                          >
                            <span>
                              {candidate.name ?? "Integrante de Música"}
                            </span>
                            {selected.includes(candidate.personId) ? null : (
                              <span className="muted">suma al equipo</span>
                            )}
                          </button>
                        </li>
                      ))
                    ) : (
                      <li className="muted">
                        Nadie del equipo de Música coincide.
                      </li>
                    )}
                  </ul>
                ) : null}
              </>
            )}
          </div>
          <SubmitButton variant="outline">Guardar equipo del día</SubmitButton>
        </form>
      )}
    </section>
  );
}
