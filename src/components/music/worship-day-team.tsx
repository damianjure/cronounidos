"use client";
import { useState } from "react";
import { PillPicker, type PickOption } from "@/components/pick/pill-picker";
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
  // Quien lidera se escribe y se elige entre todo el equipo de Música: si no
  // estaba marcado, se suma solo.
  const options: PickOption[] = day.candidates.map((candidate) => ({
    id: candidate.personId,
    name: candidate.name ?? "Integrante de Música",
  }));
  const setTeam = (next: string[]) => {
    setSelected(next);
    if (leader && !next.includes(leader)) setLeader("");
  };
  const setLeaderId = (next: string[]) => {
    const id = next[0] ?? "";
    setLeader(id);
    if (id && !selected.includes(id)) setSelected([...selected, id]);
  };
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
          <input type="hidden" name="leader" value={leader} />
          <PillPicker
            options={options}
            value={selected}
            onChange={setTeam}
            name="person"
            legend="Quiénes van a estar ese día"
            marked={leader}
            markedLabel="Lidera"
          />
          <PillPicker
            mode="single"
            options={options}
            value={leader ? [leader] : []}
            onChange={setLeaderId}
            legend="Quién lidera"
            searchLabel="Escribí para elegir quién lidera"
            noMatch="Nadie del equipo de Música coincide."
            addHint="suma al equipo"
          />
          <SubmitButton variant="outline">Guardar equipo del día</SubmitButton>
        </form>
      )}
    </section>
  );
}
