"use client";
import { KeepForm } from "@/components/keep-form";
import { useState } from "react";
import { PillPicker, type PickOption } from "@/components/pick/pill-picker";
import { SubmitButton } from "@/components/submit-button";
import { saveWorshipTeam } from "@/app/(interno)/repertorio/[id]/actions";
import { teamLine } from "@/lib/music/setlist-row";
import {
  teamOfDay,
  type WorshipDay,
  type WorshipPerson,
} from "@/lib/music/worship";

/**
 * Alabanza (S4) · primer paso de la carga en Música: el equipo de alabanza del
 * día y quién lidera. Es opcional, no se vuelve a preguntar y no frena nada: sin
 * nadie elegido se cargan igual las canciones y las voces. Solo Música lo ve.
 * Without a saved team it arrives with the proposal of the Música posts.
 */
export function WorshipDayTeam({
  meetingId,
  day,
  proposed = [],
  editable,
}: {
  meetingId: string;
  day: WorshipDay;
  /** Whoever has a Música post that day (`proposedDayTeam`). */
  proposed?: string[];
  editable: boolean;
}) {
  const current = teamOfDay(day);
  const [selected, setSelected] = useState<string[]>(
    current.pending ? proposed : current.people,
  );
  const [leader, setLeader] = useState<string>(current.leader ?? "");
  const person = (id: string): WorshipPerson | undefined =>
    day.candidates.find((candidate) => candidate.personId === id) ??
    day.team.find((member) => member.personId === id);
  const nameOf = (id: string) => person(id)?.name ?? "Integrante de Música";
  const options: PickOption[] = day.candidates.map((candidate) => ({
    id: candidate.personId,
    name: candidate.name ?? "Integrante de Música",
  }));
  const setTeam = (next: string[]) => {
    setSelected(next);
    if (leader && !next.includes(leader)) setLeader("");
  };

  if (!editable)
    return (
      <section className="panel team-row" data-worship-team="true">
        <strong>
          Equipo del día
          {current.people.length ? ` · ${current.people.length}` : ""}
        </strong>
        <small className="muted">
          {current.people.length
            ? teamLine(
                current.people.map((id) => ({
                  personId: id,
                  name: nameOf(id),
                })),
                current.leader ?? "",
              )
            : "El equipo del día todavía no está elegido."}
        </small>
      </section>
    );

  // Same order as the pills above, plus whoever is saved but left Música.
  const chosen = [
    ...options.filter((option) => selected.includes(option.id)),
    ...selected
      .filter((id) => !options.some((option) => option.id === id))
      .map((id) => ({ id, name: nameOf(id) })),
  ];
  const isProposal = current.pending && proposed.length > 0;
  const summary =
    isProposal && selected.length
      ? `Propuesto, sin guardar · ${selected.length}`
      : teamLine(
          selected.map((id) => ({ personId: id, name: nameOf(id) })),
          leader,
        );
  // One row that says who leads and who sings; it opens the picker as it was.
  return (
    <details className="panel team-fold" data-worship-team="true">
      <summary>
        <span className="team-fold-text">
          <strong>
            Equipo del día
            {selected.length && !isProposal ? ` · ${selected.length}` : ""}
          </strong>
          <small className="muted" aria-live="polite">
            {summary}
          </small>
        </span>
      </summary>
      {day.candidates.length === 0 ? (
        <p className="muted">
          No hay integrantes en el equipo de Música: cuando los haya, aparecen
          acá para elegirlos.
        </p>
      ) : (
        <KeepForm action={saveWorshipTeam} className="stack day-team-form">
          {isProposal && (
            <p className="muted">Salen de los puestos de Música.</p>
          )}
          <input type="hidden" name="meetingId" value={meetingId} />
          <input type="hidden" name="leader" value={leader} />
          <PillPicker
            options={options}
            value={selected}
            onChange={setTeam}
            name="person"
            legend="Quiénes van a estar"
            marked={leader}
            markedLabel="Lidera"
          />
          {selected.length > 0 && (
            <PillPicker
              mode="single"
              allPills
              options={chosen}
              value={leader ? [leader] : []}
              onChange={(next) => setLeader(next[0] ?? "")}
              legend="Quién lidera (opcional)"
              searchLabel="Buscar quién lidera"
              noMatch="Nadie de las personas elegidas coincide."
            />
          )}
          <SubmitButton variant="outline">Guardar equipo del día</SubmitButton>
        </KeepForm>
      )}
    </details>
  );
}
