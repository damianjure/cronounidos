"use client";
import { CATALOGUE_ROWS } from "@/lib/list-cuts";
import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { splitFullName } from "@/lib/editor/model";
import {
  responsibleGroups,
  typedActions,
  type PickerData,
} from "@/lib/staffing/responsible-list";
type Person = { id: string; name: string };
/** Past this many rows the rest stays behind a button. */

// The people of an activity: tap a person to add them, tap again to take them
// out. Typing narrows the list over the whole directory and offers «invitado»
// (this activity only) and, for who can create people, «Crear persona».
export function ResponsiblePicker({
  people,
  data,
  teams,
  teamId,
  onTeam,
  day,
  unavailable,
  selected,
  canCreatePerson,
  disabled,
  onToggle,
  onGuest,
  onCreatePerson,
}: {
  people: Person[];
  data: PickerData | null;
  teams: Person[];
  /** Empty for «Todos». */
  teamId: string;
  onTeam: (teamId: string) => void;
  day: string;
  unavailable: Set<string>;
  selected: Set<string>;
  canCreatePerson: boolean;
  disabled: boolean;
  onToggle: (personId: string) => void;
  onGuest: (name: string) => void;
  onCreatePerson: (firstName: string, lastName: string) => Promise<boolean>;
}) {
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const [creating, setCreating] = useState<{
    firstName: string;
    lastName: string;
  } | null>(null);
  const name = query.trim();
  if (creating)
    return (
      <QuickPersonForm
        initial={creating}
        disabled={disabled}
        submitLabel="Crear y agregar"
        onCancel={() => setCreating(null)}
        onSubmit={async (firstName, lastName) => {
          if (!(await onCreatePerson(firstName, lastName))) return;
          setCreating(null);
          setQuery("");
        }}
      />
    );
  const { groups, notice } = responsibleGroups({
    people,
    data,
    teamId,
    query,
    day,
    unavailable,
  });
  const total = groups.reduce((n, group) => n + group.people.length, 0);
  let room = all || name ? Infinity : CATALOGUE_ROWS;
  const actions = typedActions(query, canCreatePerson);
  return (
    <div className="responsible-picker">
      <label className="field">
        Equipo
        <select
          value={teamId}
          disabled={disabled}
          onChange={(e) => {
            onTeam(e.target.value);
            setAll(false);
          }}
        >
          <option value="">Todos</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Buscar persona
        <input
          type="search"
          autoComplete="off"
          autoCapitalize="words"
          placeholder="Escribí un nombre"
          value={query}
          disabled={disabled}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {notice && (
        <p className="muted" role="status">
          {notice}
        </p>
      )}
      {groups.map((group) => {
        // A picked person is never hidden behind «Ver todas».
        const rows = group.people.filter(
          (person) => room-- > 0 || selected.has(person.id),
        );
        if (!rows.length) return null;
        return (
          <div
            className="assign-group"
            role="group"
            aria-label={group.title}
            key={group.title}
          >
            <p className="assign-group-title">
              {group.title} <span className="muted">{group.people.length}</span>
            </p>
            {rows.map((person) => (
              <div
                className="assign-row"
                data-picked={selected.has(person.id) || undefined}
                key={person.id}
              >
                <button
                  type="button"
                  aria-pressed={selected.has(person.id)}
                  disabled={disabled}
                  onClick={() => onToggle(person.id)}
                >
                  <span className="assign-check" aria-hidden="true">
                    {selected.has(person.id) && <Check size={16} />}
                  </span>
                  <span>
                    <strong>{person.name}</strong>
                    {person.detail && <small>{person.detail}</small>}
                  </span>
                  {person.away && (
                    <span className="st" data-tone="bad">
                      No disponible
                    </span>
                  )}
                </button>
              </div>
            ))}
          </div>
        );
      })}
      {!all && !name && total > CATALOGUE_ROWS && (
        <Button type="button" variant="outline" onClick={() => setAll(true)}>
          Ver las {total}
        </Button>
      )}
      {actions.guest && (
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => {
            onGuest(name);
            setQuery("");
          }}
        >
          Agregar «{name}» como invitado
        </Button>
      )}
      {actions.create && (
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => setCreating(splitFullName(name))}
        >
          Crear persona «{name}»
        </Button>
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
