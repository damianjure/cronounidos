"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { useActionState, useState } from "react";
import { saveTeamFunctions } from "@/app/(interno)/personas/create-actions";
import { Button } from "@/components/ui/button";
export function TeamFunctionsForm({
  teamId,
  personId,
  roles,
  selected,
  secondary = false,
}: {
  teamId: string;
  personId: string;
  roles: { id: string; name: string; active: boolean }[];
  selected: string[];
  /** True when the sheet already has a primary button. */
  secondary?: boolean;
}) {
  const [values, setValues] = useState(selected);
  const [expected, setExpected] = useState(selected);
  const [state, action, pending] = useActionState(
    keepOnFailure(
      async (
        previous: import("@/lib/person-create-input").PersonCreateResult,
        form: FormData,
      ) => {
        const result = await saveTeamFunctions(previous, form);
        if (result.ok) setExpected([...values]);
        return result;
      },
    ),
    { message: "" },
  );
  return (
    <form
      action={action}
      className="editor-fields"
      onReset={(e) => e.preventDefault()}
    >
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="personId" value={personId} />
      <input type="hidden" name="expected" value={JSON.stringify(expected)} />
      <fieldset disabled={pending}>
        <legend>Funciones habituales en este equipo</legend>
        {roles
          .filter((r) => r.active || values.includes(r.id))
          .map((r) => (
            <label className="person-create-function" key={r.id}>
              <input
                type="checkbox"
                name="roleIds"
                value={r.id}
                checked={values.includes(r.id)}
                onChange={(e) =>
                  setValues((list) =>
                    e.target.checked
                      ? [...list, r.id]
                      : list.filter((v) => v !== r.id),
                  )
                }
              />
              {r.name}
              {!r.active ? " (inactiva)" : ""}
            </label>
          ))}
      </fieldset>
      {state.message && (
        <p
          role={state.ok ? "status" : "alert"}
          className={state.ok ? "form-message" : "form-message error"}
        >
          {state.message}
        </p>
      )}
      <Button
        type="submit"
        variant={secondary ? "outline" : "default"}
        disabled={pending}
      >
        {pending ? "Guardando…" : "Guardar funciones"}
      </Button>
    </form>
  );
}
