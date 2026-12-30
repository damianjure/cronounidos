"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { saveDirectoryItem } from "@/app/(interno)/personas/actions";
import { useFormFeedback } from "@/components/form-feedback";
import { Button } from "@/components/ui/button";
export function DirectoryForm({
  kind,
  item,
  teamId,
  canDeactivate = true,
}: {
  kind: "people" | "teams" | "roles";
  item?: {
    id: string;
    active: boolean;
    first_name?: string;
    last_name?: string;
    name?: string;
  };
  teamId?: string | null;
  /**
   * Only Administración deactivates a person, or a team that has a Responsable;
   * others see the box locked.
   */
  canDeactivate?: boolean;
}) {
  // An active person cannot be deactivated here without Administración;
  // reactivating and creating stay open.
  const lockActive =
    kind !== "roles" &&
    !canDeactivate &&
    item?.active !== false &&
    Boolean(item);
  const [values, setValues] = useState({
    firstName: item?.first_name ?? "",
    lastName: item?.last_name ?? "",
    name: item?.name ?? "",
    active: item?.active ?? true,
  });
  const [state, action, pending] = useActionState(
    keepOnFailure(
      async (previous: import("@/lib/ux-forms").FormResult, form: FormData) => {
        const result = await saveDirectoryItem(previous, form);
        if (result.ok && !item)
          setValues({ firstName: "", lastName: "", name: "", active: true });
        return result;
      },
    ),
    { message: "" },
  );
  const { ref: formRef, attrs, error: fieldError } = useFormFeedback(state);
  const input = (name: "firstName" | "lastName" | "name") => ({
    ...attrs(name),
    disabled: pending,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setValues((v) => ({ ...v, [name]: e.target.value })),
  });
  return (
    <form
      action={action}
      ref={formRef}
      className="editor-fields"
      // React resets a form after its action: the box would go back to «Activo».
      onReset={(event) => event.preventDefault()}
      onSubmit={() => {
        const url = new URL(location.href);
        url.searchParams.delete("ok");
        url.searchParams.delete("error");
        history.replaceState(null, "", url.pathname + url.search);
      }}
    >
      <RequiredLegend />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={item?.id ?? ""} />
      {kind === "people" ? (
        <div className="field-grid">
          <label className="field">
            <RequiredLabel>Nombre</RequiredLabel>
            <input
              aria-label="Nombre"
              name="firstName"
              required
              maxLength={100}
              {...input("firstName")}
            />
            {fieldError("firstName")}
          </label>
          <label className="field">
            <RequiredLabel>Apellido</RequiredLabel>
            <input
              aria-label="Apellido"
              name="lastName"
              required
              maxLength={100}
              {...input("lastName")}
            />
            {fieldError("lastName")}
          </label>
        </div>
      ) : (
        <>
          <label className="field">
            <RequiredLabel>Nombre</RequiredLabel>
            <input
              aria-label="Nombre"
              name="name"
              required
              maxLength={100}
              {...input("name")}
            />
            {fieldError("name")}
          </label>
          {kind === "roles" && (
            <input type="hidden" name="teamId" value={teamId ?? ""} />
          )}
        </>
      )}
      {kind === "people" && !item && (
        <p className="muted">
          Esto agrega a la persona, sin crearle una cuenta. El correo y el
          teléfono se cargan después.
        </p>
      )}
      <label className="check-row">
        <input
          type="checkbox"
          disabled={pending || lockActive}
          name="active"
          checked={values.active}
          onChange={(e) =>
            setValues((v) => ({ ...v, active: e.target.checked }))
          }
        />{" "}
        Activo
      </label>
      {lockActive && (
        <>
          {/* A locked box sends nothing, which would read as «not active»: this
          says to leave it as it is, whatever it is by now. */}
          <input type="hidden" name="activeLocked" value="1" />
          <p className="muted">
            {kind === "teams"
              ? "Solo Admin puede desactivar un equipo con Responsable."
              : "Solo Admin puede desactivar a una persona."}
          </p>
        </>
      )}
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
        {pending ? "Guardando…" : item ? "Guardar cambios" : "Agregar"}
      </Button>
    </form>
  );
}

// Reflect native URL updates too, so feedback from an older operation cannot
// compete with the inline result of the current form.
export function DirectoryNotice() {
  const params = useSearchParams();
  // Explained by PersonasNotices or next to the team's roles.
  if (["responsable", "rol-uso"].includes(params.get("error") ?? ""))
    return null;
  if (params.get("error"))
    return (
      <p className="notice error" role="alert">
        {params.get("error") === "acceso"
          ? "No tenés permiso para ese cambio."
          : params.get("error") === "confirmar"
            ? "Confirmá la eliminación para continuar."
            : params.get("error") === "datos"
              ? "Revisá los datos enviados."
              : params.get("error") === "uso"
                ? "El registro está en uso o no se puede eliminar."
                : params.get("error") === "bloqueado"
                  ? "Los equipos base no se pueden eliminar."
                  : params.get("error") === "con-responsable"
                    ? "Solo Admin puede eliminar un equipo que tiene Responsable o una propuesta en espera."
                    : "No se pudo guardar. Revisá si ya existe o está en uso."}
      </p>
    );
  // Other flags carry their own notice (PersonasNotices): never show two.
  return params.get("ok") === "1" ? (
    <p className="notice" role="status">
      Directorio actualizado.
    </p>
  ) : null;
}
