"use client";

import { useState } from "react";

type Option = { id: string; label: string };

// «Persona / Grupo»: one choice instead of two selects joined by «o». Only the
// field that applies is rendered, so only that value is submitted; the
// availability reason belongs to a person, never to a group.
export function ParticipantTarget({
  people,
  groups,
}: {
  people: Option[];
  groups: Option[];
}) {
  const [kind, setKind] = useState<"person" | "group">("person");
  return (
    <>
      <fieldset className="segmented">
        <legend>Quién participa</legend>
        <label>
          <input
            type="radio"
            name="targetKind"
            value="person"
            checked={kind === "person"}
            onChange={() => setKind("person")}
          />
          <span>Persona</span>
        </label>
        <label>
          <input
            type="radio"
            name="targetKind"
            value="group"
            checked={kind === "group"}
            onChange={() => setKind("group")}
          />
          <span>Grupo</span>
        </label>
      </fieldset>
      {kind === "person" ? (
        <>
          <label className="field">
            Persona
            <select name="personId" defaultValue="" required>
              <option value="">Elegí una persona</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Función (bienvenida, oración, cierre…)
            <input name="function" maxLength={80} />
          </label>
          <label className="field">
            Motivo de excepción de disponibilidad (opcional)
            <input name="unavailableReason" minLength={3} maxLength={300} />
          </label>
        </>
      ) : (
        <label className="field">
          Grupo
          <select name="groupId" defaultValue="" required>
            <option value="">Elegí un grupo</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
