"use client";

import { keepOnFailure } from "@/lib/keep-on-failure";
import { useActionState, useId, useState } from "react";
import {
  savePersonBirthday,
  savePersonNote,
  type PrivateResult,
} from "@/app/(interno)/personas/[id]/private-actions";
import { useFormFeedback } from "@/components/form-feedback";
import { Button } from "@/components/ui/button";
import type { Birthday } from "@/lib/person-private";

const NOTE_MAX = 280;
const monthName = new Intl.DateTimeFormat("es-AR", {
  month: "long",
  timeZone: "UTC",
});
const months = Array.from({ length: 12 }, (_, i) =>
  monthName.format(new Date(Date.UTC(2026, i, 1))),
);

const message = (state: PrivateResult) =>
  state.message && (
    <p
      className={`form-message ${state.ok ? "" : "error"}`}
      role={state.ok ? "status" : "alert"}
      tabIndex={-1}
    >
      {state.message}
    </p>
  );

/**
 * The value the form was opened with goes with every save. It is kept from the
 * first render on purpose: if the page refreshes under an open form, taking the
 * new value would let the old text replace it in silence.
 */
export function PersonNoteForm({
  personId,
  note,
}: {
  personId: string;
  note: string | null;
}) {
  const id = useId();
  const [opened] = useState(note ?? "");
  const [value, setValue] = useState(opened);
  const [state, action, pending] = useActionState(
    keepOnFailure(savePersonNote),
    {
      message: "",
    } as PrivateResult,
  );
  const { ref, attrs, error } = useFormFeedback(state);
  return (
    <form
      action={action}
      ref={ref}
      className="editor-fields"
      onReset={(event) => event.preventDefault()}
    >
      <input type="hidden" name="personId" value={personId} />
      <input
        type="hidden"
        name="expected"
        value={state.expected ?? opened}
        readOnly
      />
      <div className="field">
        <label htmlFor={`${id}-note`}>Nota interna</label>
        <textarea
          id={`${id}-note`}
          name="note"
          rows={4}
          maxLength={NOTE_MAX}
          value={value}
          readOnly={pending}
          {...attrs("note")}
          aria-describedby={[attrs("note")["aria-describedby"], `${id}-help`]
            .filter(Boolean)
            .join(" ")}
          onChange={(event) => setValue(event.target.value)}
        />
        <small id={`${id}-help`}>
          {value.length} de {NOTE_MAX}. Vacía, se borra.
        </small>
        {error("note")}
      </div>
      {message(state)}
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : "Guardar nota"}
      </Button>
    </form>
  );
}

export function PersonBirthdayForm({
  personId,
  birthday,
}: {
  personId: string;
  birthday: Birthday | null;
}) {
  const id = useId();
  const [opened] = useState(birthday ? JSON.stringify(birthday) : "");
  const [values, setValues] = useState({
    day: birthday ? String(birthday.day) : "",
    month: birthday ? String(birthday.month) : "",
    year: birthday?.year ? String(birthday.year) : "",
  });
  const [state, action, pending] = useActionState(
    keepOnFailure(savePersonBirthday),
    {
      message: "",
    } as PrivateResult,
  );
  const { ref, attrs, error } = useFormFeedback(state);
  const set =
    (name: keyof typeof values) => (event: { target: { value: string } }) =>
      setValues((old) => ({ ...old, [name]: event.target.value }));
  return (
    <form
      action={action}
      ref={ref}
      className="editor-fields"
      onReset={(event) => event.preventDefault()}
    >
      <input type="hidden" name="personId" value={personId} />
      <input
        type="hidden"
        name="expected"
        value={state.expected ?? opened}
        readOnly
      />
      <div className="stack-compact">
        {/* Wraps instead of overflowing when the phone enlarges the letter. */}
        <div
          role="group"
          aria-label="Cumpleaños"
          aria-describedby={`${id}-help`}
          className="flex flex-wrap gap-2"
        >
          <div className="field min-w-[4rem] flex-1">
            <label htmlFor={`${id}-day`}>Día</label>
            <input
              id={`${id}-day`}
              name="day"
              inputMode="numeric"
              autoComplete="off"
              maxLength={2}
              value={values.day}
              readOnly={pending}
              {...attrs("birthday")}
              onChange={set("day")}
            />
          </div>
          <div className="field min-w-[8.5rem] flex-[2]">
            <label htmlFor={`${id}-month`}>Mes</label>
            <select
              id={`${id}-month`}
              name="month"
              value={values.month}
              onChange={set("month")}
            >
              <option value="">Elegir</option>
              {months.map((name, index) => (
                <option key={name} value={index + 1}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="field min-w-[5rem] flex-1">
            <label htmlFor={`${id}-year`}>Año</label>
            <input
              id={`${id}-year`}
              name="year"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={values.year}
              readOnly={pending}
              onChange={set("year")}
            />
          </div>
        </div>
        <small id={`${id}-help`} className="muted">
          El año es opcional. Todo vacío, se borra.
        </small>
        {error("birthday")}
      </div>
      {message(state)}
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : "Guardar cumpleaños"}
      </Button>
    </form>
  );
}
