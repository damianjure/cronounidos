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
      <QuickPersonForm
        initial={creating}
        disabled={disabled}
        submitLabel="Crear y elegir"
        onCancel={() => setCreating(null)}
        onSubmit={async (firstName, lastName) => {
          if (!(await onCreatePerson(firstName, lastName))) return;
          setCreating(null);
          setQuery("");
        }}
      />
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
          autoCapitalize="words"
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
// Quick directory add: first and last name only. Shared by «Crear persona»
// and «Pasar a persona».
export function QuickPersonForm({
  initial,
  disabled,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: { firstName: string; lastName: string };
  disabled: boolean;
  submitLabel: string;
  onSubmit: (firstName: string, lastName: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  return (
    <fieldset className="quick-person" disabled={disabled || saving}>
      <legend>Crear persona en el directorio</legend>
      <div className="field-grid">
        <label className="field">
          Nombre
          <input
            value={value.firstName}
            maxLength={100}
            onChange={(e) => setValue({ ...value, firstName: e.target.value })}
          />
        </label>
        <label className="field">
          Apellido
          <input
            value={value.lastName}
            maxLength={100}
            onChange={(e) => setValue({ ...value, lastName: e.target.value })}
          />
        </label>
      </div>
      <div className="editor-add-actions">
        <Button
          type="button"
          disabled={!value.firstName.trim() || !value.lastName.trim()}
          onClick={async () => {
            setSaving(true);
            try {
              await onSubmit(value.firstName.trim(), value.lastName.trim());
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? "Creando…" : submitLabel}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </fieldset>
  );
}
