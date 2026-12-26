"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { PersonMatch } from "@/lib/person-matches";

/**
 * The directory person an account is linked to. Approving it unlinked creates
 * a new person on its first entry, so when somebody in the directory already
 * looks like it, linking is one tap and leaving it unlinked asks for a yes.
 */
export function PersonLinkField({
  form,
  people,
  current,
  matches = [],
}: {
  form: string;
  people: { id: string; name: string }[];
  current: string;
  matches?: PersonMatch[];
}) {
  const [personId, setPersonId] = useState(current);
  return (
    <>
      <label className="field">
        Persona del directorio
        <select
          name="personId"
          form={form}
          value={personId}
          onChange={(event) => setPersonId(event.target.value)}
        >
          <option value="">Sin vincular</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {personId === "" && matches.length > 0 && (
        <section
          className="notice person-twins"
          aria-label="Personas parecidas"
        >
          <h3>¿Ya está en el directorio?</h3>
          <ul className="member-list">
            {matches.map((m) => (
              <li key={m.id}>
                {m.name}{" "}
                <span className="muted">
                  ({m.reason === "email" ? "mismo correo" : "mismo nombre"})
                </span>{" "}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPersonId(m.id)}
                >
                  Usar esta persona
                </Button>
              </li>
            ))}
          </ul>
          <label className="check-row">
            <input type="checkbox" form={form} required />
            Es otra persona
          </label>
        </section>
      )}
    </>
  );
}
