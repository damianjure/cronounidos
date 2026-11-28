"use client";
import { useState } from "react";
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

  return (
    <section className="panel" data-worship-team="true">
      <h2>Equipo del día</h2>
      <p className="muted">
        {current.people.length
          ? `${current.people.length} ${current.people.length === 1 ? "persona" : "personas"}${
              leaderName ? ` · Lidera ${leaderName}` : " · Sin líder marcado"
            }`
          : "Todavía no elegiste a nadie. El equipo del día es opcional."}
      </p>
      <p className="muted">{TEAM_LATER_HINT}</p>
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
          <fieldset
            className="stack"
            style={{ border: 0, padding: 0, margin: 0 }}
          >
            <legend className="muted">Quiénes van a estar ese día</legend>
            {day.candidates.map((candidate) => (
              <label key={candidate.personId} className="field">
                <input
                  type="checkbox"
                  checked={selected.includes(candidate.personId)}
                  onChange={() => toggle(candidate.personId)}
                />
                {candidate.name ?? "Integrante de Música"}
                {candidate.personId === current.leader ? " · Lidera" : ""}
              </label>
            ))}
          </fieldset>
          <label className="field">
            Quién lidera
            <select
              name="leader"
              value={leader}
              onChange={(event) => setLeader(event.target.value)}
            >
              <option value="">Sin líder marcado</option>
              {selected.map((id) => (
                <option key={id} value={id}>
                  {nameOf(id)}
                </option>
              ))}
            </select>
          </label>
          <SubmitButton variant="outline">Guardar equipo del día</SubmitButton>
        </form>
      )}
    </section>
  );
}
