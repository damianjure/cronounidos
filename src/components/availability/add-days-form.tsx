"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { useActionState, useState } from "react";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { SubmitButton } from "@/components/submit-button";
import { Field } from "@/components/ui/field";
import { useFormFeedback } from "@/components/form-feedback";
import { addUnavailability } from "@/app/(interno)/disponibilidad/actions";

// Controlled, so a rejected save keeps the dates and the note (acta L1566).
export function AddDaysForm({
  personId,
  today,
  mine,
  embedded,
}: {
  personId: string;
  today: string;
  mine: boolean;
  /** Inside Mi servicio: saving comes back there. */
  embedded: boolean;
}) {
  const [state, action] = useActionState(keepOnFailure(addUnavailability), {
    message: "",
  });
  const { ref } = useFormFeedback(state);
  const [values, setValues] = useState({ startsOn: "", endsOn: "", note: "" });
  const set =
    (name: keyof typeof values) =>
    (event: React.ChangeEvent<HTMLInputElement>) =>
      setValues((v) => ({ ...v, [name]: event.target.value }));
  return (
    <form action={action} ref={ref} className="field-grid">
      <RequiredLegend />
      <input type="hidden" name="personId" value={personId} />
      {embedded && <input type="hidden" name="volver" value="mi-servicio" />}
      {state.message && (
        <p className="notice error" role="alert" tabIndex={-1}>
          {state.message}
        </p>
      )}
      <label className="field">
        <RequiredLabel>Desde</RequiredLabel>
        <input
          type="date"
          name="startsOn"
          min={today}
          required
          data-empty={values.startsOn ? undefined : ""}
          data-placeholder="Elegí una fecha"
          value={values.startsOn}
          onChange={set("startsOn")}
        />
      </label>
      <label className="field">
        Hasta (opcional)
        <input
          type="date"
          name="endsOn"
          min={today}
          data-empty={values.endsOn ? undefined : ""}
          data-placeholder="Elegí una fecha"
          value={values.endsOn}
          onChange={set("endsOn")}
        />
      </label>
      <Field
        id="nota"
        label="Nota (opcional)"
        hint={`Solo la ven ${mine ? "vos" : "esta persona"} y Admin.`}
      >
        {(attrs) => (
          <input
            name="note"
            maxLength={300}
            value={values.note}
            onChange={set("note")}
            {...attrs}
          />
        )}
      </Field>
      <div>
        <SubmitButton variant="outline">Avisar estas fechas</SubmitButton>
      </div>
    </form>
  );
}
