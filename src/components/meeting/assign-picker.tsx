"use client";
import { useState } from "react";
import { ALL_PILLS_MAX, matchOptions } from "@/components/pick/pill-picker";
import { SubmitButton } from "@/components/submit-button";
import { Field } from "@/components/ui/field";
import { confirmLabel, type AssignGroup } from "@/lib/staffing/assign-list";

/**
 * The person list of the assignment sheet: tap a person, then the button under
 * that row confirms. Nothing is sent until the confirmation, so a stray touch
 * assigns nobody.
 */
export function AssignPicker({
  groups,
  idPrefix,
  choices,
}: {
  groups: AssignGroup[];
  idPrefix: string;
  /** Instead of «Asignar a …»: what can be done with the picked person. Each
   *  one is sent as `operation`; `named` adds the person's first name. */
  choices?: {
    value: string;
    label: string;
    named?: boolean;
    variant?: "outline";
  }[];
}) {
  const [picked, setPicked] = useState("");
  const [query, setQuery] = useState("");
  const people = groups.flatMap((g) => g.people);
  if (!people.length)
    return <p className="muted">Este equipo no tiene a quién asignar.</p>;
  const shown = new Set(
    matchOptions(people, query, people.length).map((p) => p.id),
  );
  return (
    <>
      {people.length > ALL_PILLS_MAX && (
        <label className="field">
          Buscar
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}
      {groups.map((group) => {
        const rows = group.people.filter(
          (p) => shown.has(p.id) || p.id === picked,
        );
        if (!rows.length) return null;
        return (
          <fieldset className="assign-group" key={group.title}>
            <legend>
              {group.title} <span className="muted">{rows.length}</span>
            </legend>
            {rows.map((person) => (
              <div
                className="assign-row"
                data-picked={person.id === picked || undefined}
                key={person.id}
              >
                <label>
                  <input
                    type="radio"
                    name="personId"
                    value={person.id}
                    checked={person.id === picked}
                    onChange={() => setPicked(person.id)}
                    required
                  />
                  <span>
                    <strong>{person.name}</strong>
                    {person.detail && <small>{person.detail}</small>}
                  </span>
                  {person.away && (
                    <span className="pill" data-state="unavailable">
                      No disponible
                    </span>
                  )}
                </label>
                {person.id === picked && (
                  <div className="assign-confirm">
                    {person.away && (
                      <Field
                        id={`${idPrefix}-motivo`}
                        label="Motivo para asignarla igual"
                        hint="Queda registrado para Coordinación. Entre 3 y 300 caracteres."
                      >
                        {(attrs) => (
                          <input
                            name="unavailableReason"
                            minLength={3}
                            maxLength={300}
                            required
                            {...attrs}
                          />
                        )}
                      </Field>
                    )}
                    {choices ? (
                      choices.map((choice) => (
                        <SubmitButton
                          key={choice.value}
                          name="operation"
                          value={choice.value}
                          variant={choice.variant}
                        >
                          {choice.named
                            ? `${choice.label} ${person.name.split(" ")[0]}`
                            : choice.label}
                        </SubmitButton>
                      ))
                    ) : (
                      <SubmitButton name="ack" value="yes">
                        {confirmLabel(person)}
                      </SubmitButton>
                    )}
                  </div>
                )}
              </div>
            ))}
          </fieldset>
        );
      })}
    </>
  );
}
