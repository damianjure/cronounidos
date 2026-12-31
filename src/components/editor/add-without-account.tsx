"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { splitFullName } from "@/lib/editor/model";

type AddProps = {
  canCreatePerson: boolean;
  disabled: boolean;
  /** False when it was refused (repeated or full): the form stays open. */
  onGuest: (name: string) => boolean;
  onCreatePerson: (firstName: string, lastName: string) => Promise<boolean>;
};

/** Open or closed, and the focus back on the button after closing. */
export function useAddWithoutAccount() {
  const [adding, setAdding] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (!adding && opened.current) button.current?.focus();
    opened.current = adding;
  }, [adding]);
  return { adding, setAdding, button };
}

export function AddWithoutAccountButton({
  buttonRef,
  disabled,
  onClick,
}: {
  buttonRef: React.Ref<HTMLButtonElement>;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      ref={buttonRef}
      type="button"
      variant="outline"
      disabled={disabled}
      onClick={onClick}
    >
      + Sumar a alguien sin cuenta
    </Button>
  );
}

// For this activity only (a guest) or, for who can create people, into the
// directory too. The directory keeps first and last name apart, so that choice
// shows both fields: «Juan García López» cannot be split by guessing.
export function AddWithoutAccountForm({
  name: initialName,
  canCreatePerson,
  disabled,
  onGuest,
  onCreatePerson,
  onClose,
}: AddProps & { name: string; onClose: (added: boolean) => void }) {
  const [name, setName] = useState(initialName);
  const [person, setPerson] = useState<ReturnType<typeof splitFullName> | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);
  const ready = person
    ? person.firstName.trim() && person.lastName.trim()
    : name.trim();
  const add = async () => {
    if (!ready || saving) return;
    if (!person) {
      if (onGuest(name.trim())) onClose(true);
      return;
    }
    setSaving(true);
    try {
      if (await onCreatePerson(person.firstName.trim(), person.lastName.trim()))
        onClose(true);
    } finally {
      setSaving(false);
    }
  };
  const field = {
    type: "text",
    autoComplete: "off",
    autoCapitalize: "words",
    // Enter adds; it never submits the form of the whole activity.
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      void add();
    },
  };
  return (
    <fieldset
      className="quick-person add-without-account"
      disabled={disabled || saving}
    >
      <legend>Sumar a alguien sin cuenta</legend>
      {person ? (
        <div className="field-grid">
          <label className="field">
            Nombre
            <input
              {...field}
              maxLength={100}
              value={person.firstName}
              onChange={(e) =>
                setPerson({ ...person, firstName: e.target.value })
              }
            />
          </label>
          <label className="field">
            Apellido
            <input
              {...field}
              maxLength={100}
              value={person.lastName}
              onChange={(e) =>
                setPerson({ ...person, lastName: e.target.value })
              }
            />
          </label>
        </div>
      ) : (
        <label className="field">
          Nombre y apellido
          <input
            {...field}
            ref={first}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
      )}
      {canCreatePerson ? (
        <div role="radiogroup" aria-label="Por cuánto tiempo">
          <label>
            <input
              type="radio"
              name="without-account"
              checked={!person}
              onChange={() => {
                if (person)
                  setName(`${person.firstName} ${person.lastName}`.trim());
                setPerson(null);
              }}
            />
            <span>
              <strong>Solo esta vez</strong>
              <small>Queda solo en esta actividad.</small>
            </span>
          </label>
          <label>
            <input
              type="radio"
              name="without-account"
              checked={!!person}
              onChange={() => setPerson(splitFullName(name))}
            />
            <span>
              <strong>Guardar en el directorio</strong>
              <small>La podés elegir en otras reuniones.</small>
            </span>
          </label>
        </div>
      ) : (
        <p className="muted">Queda solo en esta actividad.</p>
      )}
      <p className="muted">No le llega ningún aviso: avisale vos.</p>
      <div className="editor-add-actions">
        <Button
          type="button"
          variant="outline"
          disabled={!ready}
          onClick={() => void add()}
        >
          {saving ? "Sumando…" : "Sumar"}
        </Button>
        <Button type="button" variant="text" onClick={() => onClose(false)}>
          Cancelar
        </Button>
      </div>
    </fieldset>
  );
}

/** Button and form together, for where there is no search next to it. */
export function AddWithoutAccount(props: AddProps) {
  const { adding, setAdding, button } = useAddWithoutAccount();
  return adding ? (
    <AddWithoutAccountForm
      {...props}
      name=""
      onClose={() => setAdding(false)}
    />
  ) : (
    <AddWithoutAccountButton
      buttonRef={button}
      disabled={props.disabled}
      onClick={() => setAdding(true)}
    />
  );
}
