"use client";

import { keepOnFailure } from "@/lib/keep-on-failure";
import { useActionState, useId, useState } from "react";
import { savePersonContact } from "@/app/(interno)/personas/actions";
import { useFormFeedback } from "@/components/form-feedback";
import { Button } from "@/components/ui/button";

export function ContactForm({
  personId,
  email,
  phone,
}: {
  personId: string;
  email: string | null;
  phone: string | null;
}) {
  const id = useId();
  const [values, setValues] = useState({
    email: email ?? "",
    phone: phone ?? "",
  });
  const [state, action, pending] = useActionState(
    keepOnFailure(savePersonContact),
    {
      message: "",
    },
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
      <p className="muted">Opcional. No crea cuenta ni manda correos.</p>
      <div className="field">
        <label htmlFor={`${id}-email`}>Correo de contacto</label>
        <input
          name="email"
          id={`${id}-email`}
          type="email"
          autoComplete="off"
          autoCapitalize="none"
          maxLength={254}
          value={values.email}
          disabled={pending}
          {...attrs("email")}
          onChange={(event) =>
            setValues({ ...values, email: event.target.value })
          }
        />
        {error("email")}
      </div>
      <div className="field">
        <label htmlFor={`${id}-phone`}>Teléfono de contacto</label>
        <input
          name="phone"
          id={`${id}-phone`}
          type="tel"
          autoComplete="off"
          enterKeyHint="next"
          maxLength={30}
          value={values.phone}
          disabled={pending}
          {...attrs("phone")}
          aria-describedby={[
            attrs("phone")["aria-describedby"],
            `${id}-phone-help`,
          ]
            .filter(Boolean)
            .join(" ")}
          onChange={(event) =>
            setValues({ ...values, phone: event.target.value })
          }
        />
        <small id={`${id}-phone-help`}>
          Incluí el código de país, por ejemplo +54.
        </small>
        {error("phone")}
      </div>
      {state.message && (
        <p
          className={`form-message ${state.ok ? "" : "error"}`}
          role={state.ok ? "status" : "alert"}
          tabIndex={-1}
        >
          {state.message}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : "Guardar contacto"}
      </Button>
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <dl className="facts">
          <dt>Quién edita</dt>
          <dd>
            Admin y el Coordinador de reunión. Los Responsables solo consultan
            los de su equipo.
          </dd>
        </dl>
      </details>
    </form>
  );
}
