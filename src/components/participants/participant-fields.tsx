"use client";
import { useState } from "react";
import { SubmitButton } from "@/components/submit-button";

type Option = { id: string; label: string };

// Person and group exclude each other, so the form asks «¿Quién?» once and
// shows only the field that applies. The server still validates that exactly
// one of personId / groupId arrives; an unmounted field is simply not sent.
export function ParticipantFields({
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
        <legend>¿Quién?</legend>
        <label>
          <input
            type="radio"
            name="who"
            value="person"
            checked={kind === "person"}
            onChange={() => setKind("person")}
          />
          <span>Persona</span>
        </label>
        <label>
          <input
            type="radio"
            name="who"
            value="group"
            checked={kind === "group"}
            onChange={() => setKind("group")}
          />
          <span>Grupo</span>
        </label>
      </fieldset>
      {kind === "person" ? (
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
      <label className="field">
        Función
        <span className="muted field-hint">bienvenida, oración, cierre…</span>
        <input name="function" maxLength={80} />
      </label>
      {kind === "person" && (
        <label className="field">
          Motivo de excepción de disponibilidad (opcional)
          <span className="muted field-hint">
            Solo para una persona que marcó que no está disponible.
          </span>
          <input name="unavailableReason" minLength={3} maxLength={300} />
        </label>
      )}
      <SubmitButton>
        {kind === "person" ? "Agregar participante" : "Agregar grupo"}
      </SubmitButton>
    </>
  );
}
