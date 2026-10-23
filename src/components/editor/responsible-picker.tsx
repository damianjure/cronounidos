"use client";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { matchPeople, splitFullName } from "@/lib/editor/model";
type Person = { id: string; name: string };
type Option =
  { kind: "person"; person: Person } | { kind: "guest" } | { kind: "create" };
// One field for responsibles: directory suggestions while typing, then
// «Agregar como invitado» (this activity only) and, for who can create
// people, «Crear persona» (stays in the directory).
export function ResponsiblePicker({
  people,
  unavailable,
  selected,
  canCreatePerson,
  disabled,
  onSelect,
  onGuest,
  onCreatePerson,
}: {
  people: Person[];
  unavailable: Set<string>;
  selected: string;
  canCreatePerson: boolean;
  disabled: boolean;
  onSelect: (personId: string) => void;
  onGuest: (name: string) => void;
  onCreatePerson: (firstName: string, lastName: string) => Promise<boolean>;
}) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [creating, setCreating] = useState<{
    firstName: string;
    lastName: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const name = query.trim();
  const chosen = people.find((p) => p.id === selected);
  const options: Option[] = name
    ? [
        ...matchPeople(people, name).map(
          (person) => ({ kind: "person", person }) as const,
        ),
        { kind: "guest" },
        ...(canCreatePerson ? [{ kind: "create" } as const] : []),
      ]
    : [];
  const shown = open && options.length > 0;
  function pick(option: Option) {
    if (option.kind === "person") {
      onSelect(option.person.id);
      setQuery("");
    } else if (option.kind === "guest") {
      onGuest(name);
      setQuery("");
    } else setCreating(splitFullName(name));
    setOpen(false);
    setActive(0);
  }
  if (creating)
    return (
      <fieldset className="quick-person" disabled={disabled || saving}>
        <legend>Crear persona en el directorio</legend>
        <div className="field-grid">
          <label className="field">
            Nombre
            <input
              value={creating.firstName}
              maxLength={100}
              onChange={(e) =>
                setCreating({ ...creating, firstName: e.target.value })
              }
            />
          </label>
          <label className="field">
            Apellido
            <input
              value={creating.lastName}
              maxLength={100}
              onChange={(e) =>
                setCreating({ ...creating, lastName: e.target.value })
              }
            />
          </label>
        </div>
        <div className="editor-add-actions">
          <Button
            type="button"
            disabled={!creating.firstName.trim() || !creating.lastName.trim()}
            onClick={async () => {
              setSaving(true);
              const ok = await onCreatePerson(
                creating.firstName.trim(),
                creating.lastName.trim(),
              );
              setSaving(false);
              if (ok) {
                setCreating(null);
                setQuery("");
              }
            }}
          >
            {saving ? "Creando…" : "Crear y elegir"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setCreating(null)}
          >
            Cancelar
          </Button>
        </div>
      </fieldset>
    );
  return (
    <div className="responsible-picker">
      <label className="field">
        Persona o invitado
        <input
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={shown}
          aria-controls={listId}
          aria-activedescendant={shown ? `${listId}-${active}` : undefined}
          autoComplete="off"
          placeholder="Escribí un nombre"
          value={query}
          disabled={disabled}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (!shown) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              setActive((i) => (i + step + options.length) % options.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              pick(options[active]);
            } else if (e.key === "Escape") setOpen(false);
          }}
        />
      </label>
      {shown && (
        <ul id={listId} role="listbox" className="responsible-options">
          {options.map((option, index) => (
            <li
              key={option.kind === "person" ? option.person.id : option.kind}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              data-kind={option.kind}
              // Keep focus in the field until the option is picked.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(option)}
            >
              {option.kind === "person"
                ? unavailable.has(option.person.id)
                  ? `${option.person.name} · no disponible ese día`
                  : option.person.name
                : option.kind === "guest"
                  ? `+ Agregar “${name}” como invitado`
                  : `+ Crear persona “${name}”`}
            </li>
          ))}
        </ul>
      )}
      {chosen && (
        <p className="muted" role="status">
          Elegida: <strong>{chosen.name}</strong>
          {unavailable.has(chosen.id) ? " · no disponible ese día" : ""}
        </p>
      )}
    </div>
  );
}
