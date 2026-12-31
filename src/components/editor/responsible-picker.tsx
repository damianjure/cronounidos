"use client";
import { CATALOGUE_ROWS } from "@/lib/list-cuts";
import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  responsibleGroups,
  type PickerData,
} from "@/lib/staffing/responsible-list";
import {
  AddWithoutAccountButton,
  AddWithoutAccountForm,
  useAddWithoutAccount,
} from "./add-without-account";
type Person = { id: string; name: string };
/** Past this many rows the rest stays behind a button. */

// The people of an activity: tap a person to add them, tap again to take them
// out. Typing narrows the list over the whole directory. «Sumar a alguien sin
// cuenta» is always in sight and takes along what was typed; `offerAdd` is off
// where the tab shows it on its own.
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
  offerAdd = true,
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
  onGuest: (name: string) => boolean;
  onCreatePerson: (firstName: string, lastName: string) => Promise<boolean>;
  offerAdd?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const { adding, setAdding, button } = useAddWithoutAccount();
  const name = query.trim();
  if (adding)
    return (
      <AddWithoutAccountForm
        name={name}
        canCreatePerson={canCreatePerson}
        disabled={disabled}
        onGuest={onGuest}
        onCreatePerson={onCreatePerson}
        onClose={(added) => {
          if (added) setQuery("");
          setAdding(false);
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
      {offerAdd && (
        <AddWithoutAccountButton
          buttonRef={button}
          disabled={disabled}
          onClick={() => setAdding(true)}
        />
      )}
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
    </div>
  );
}
// Quick directory add: first and last name only, for a guest that moves
// to the directory.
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
