"use client";

import { useState } from "react";
import { PillPicker } from "@/components/pick/pill-picker";
import { SubmitButton } from "@/components/submit-button";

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
  const [person, setPerson] = useState<string[]>([]);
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
          {/* The directory can be long: type to find, never a long dropdown. */}
          <PillPicker
            mode="single"
            options={people.map((p) => ({ id: p.id, name: p.label }))}
            value={person}
            onChange={setPerson}
            name="personId"
            legend="Persona"
            legendClassName="field-label"
            searchLabel="Buscar a la persona"
            required
          />
          <label className="field">
            Función (bienvenida, oración, cierre…)
            <input name="function" maxLength={80} />
          </label>
          <label className="field">
            Si marcó que no podía, ¿por qué participa igual? (opcional)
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
      {/* The button names what is being added (review 08/12/2026). */}
      <SubmitButton>
        {kind === "person" ? "Agregar persona" : "Agregar grupo"}
      </SubmitButton>
    </>
  );
}
