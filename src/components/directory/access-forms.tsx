"use client";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useReviewFocus } from "@/components/use-review-focus";
import { useActionState, useState, useId } from "react";
import {
  provisionAccountInline,
  sendDirectoryRequest,
  approveDirectoryRequest,
  type ProvisionResult,
} from "@/app/(interno)/administracion/inline-actions";
import { Button } from "@/components/ui/button";
import { useFormFeedback } from "@/components/form-feedback";
export function ProvisionAccountForm() {
  const id = useId();
  const [values, setValues] = useState({
    displayName: "",
    email: "",
    mode: "invite",
    password: "",
  });
  const [confirm, setConfirm] = useState(false);
  const { trigger: reviewTrigger, confirm: reviewConfirm } =
    useReviewFocus(confirm);
  const [state, action, pending] = useActionState(
    async (prev: ProvisionResult, form: FormData) => {
      const result = await provisionAccountInline(prev, form);
      if (result.ok || result.userId || result.uncertain)
        setValues((v) => ({ ...v, password: "" }));
      return result;
    },
    { message: "" },
  );
  const { ref, attrs, error } = useFormFeedback(state);
  return (
    <form
      ref={ref}
      action={action}
      className="editor-fields"
      onReset={(e) => e.preventDefault()}
      onSubmit={(e) => {
        if (!confirm && !state.userId) {
          e.preventDefault();
          setConfirm(true);
        }
      }}
    >
      <RequiredLegend />
      <fieldset
        disabled={
          pending || state.ok || state.uncertain || Boolean(state.userId)
        }
        className="person-create-section"
      >
        {(["displayName", "email"] as const).map((name) => (
          <div className="field" key={name}>
            <label htmlFor={`${id}-${name}`}>
              <RequiredLabel>
                {name === "displayName" ? "Nombre visible" : "Correo"}
              </RequiredLabel>
            </label>
            <input
              id={`${id}-${name}`}
              type={name === "email" ? "email" : "text"}
              name={name}
              required
              minLength={name === "displayName" ? 2 : undefined}
              maxLength={name === "displayName" ? 100 : 254}
              value={values[name]}
              {...attrs(name)}
              onChange={(e) => {
                setValues((v) => ({ ...v, [name]: e.target.value }));
                setConfirm(false);
              }}
            />
            {error(name)}
          </div>
        ))}
        <div className="field">
          <label htmlFor={`${id}-mode`}>Método</label>
          <select
            id={`${id}-mode`}
            name="mode"
            value={values.mode}
            onChange={(e) => {
              setValues((v) => ({ ...v, mode: e.target.value, password: "" }));
              setConfirm(false);
            }}
          >
            <option value="invite">Invitar por correo</option>
            <option value="create">Crear con contraseña temporal</option>
          </select>
        </div>
        {values.mode === "create" && (
          <div className="field">
            <label htmlFor={`${id}-password`}>
              <RequiredLabel>Contraseña temporal</RequiredLabel>
            </label>
            <input
              id={`${id}-password`}
              type="password"
              autoComplete="new-password"
              name="password"
              minLength={10}
              maxLength={128}
              required
              value={values.password}
              {...attrs("password")}
              onChange={(e) =>
                setValues((v) => ({ ...v, password: e.target.value }))
              }
            />
            {error("password")}
          </div>
        )}
      </fieldset>
      {state.userId && !state.ok && (
        <input type="hidden" name="resumeUserId" value={state.userId} />
      )}
      {state.message && (
        <p
          tabIndex={-1}
          className={state.ok ? "form-message" : "form-message error"}
          role={state.ok ? "status" : "alert"}
        >
          {state.message}
        </p>
      )}
      {!state.ok &&
        !state.uncertain &&
        (state.userId ? (
          <Button type="submit" disabled={pending}>
            Reintentar solo el registro
          </Button>
        ) : confirm ? (
          <section className="notice">
            <h3>Confirmar acceso pendiente</h3>
            <p>
              {values.email} ·{" "}
              {values.mode === "invite"
                ? "Se solicitará un correo de invitación."
                : "Se creará la cuenta con la contraseña indicada."}{" "}
              No se aprueba ni vincula una persona automáticamente.
            </p>
            <div className="toolbar">
              <Button ref={reviewConfirm} type="submit" disabled={pending}>
                {pending
                  ? "Procesando…"
                  : values.mode === "invite"
                    ? "Confirmar invitación"
                    : "Confirmar creación"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => setConfirm(false)}
              >
                Volver sin enviar
              </Button>
            </div>
          </section>
        ) : (
          <Button
            ref={reviewTrigger}
            type="button"
            onClick={() => setConfirm(true)}
          >
            {values.mode === "invite"
              ? "Revisar invitación…"
              : "Revisar creación…"}
          </Button>
        ))}
    </form>
  );
}
export function DirectoryRequestControls({
  id,
  email,
  status,
  userKnown,
  summary,
}: {
  id: string;
  email: string | null;
  status: string;
  userKnown: boolean;
  summary: string;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const { trigger: reviewTrigger, confirm: reviewConfirm } =
    useReviewFocus(confirmed);
  const [value, setValue] = useState(email ?? "");
  const [state, action, pending] = useActionState(
    status === "pending" ? approveDirectoryRequest : sendDirectoryRequest,
    { message: "" },
  );
  const { ref, attrs, error } = useFormFeedback(state);
  const fieldId = useId();
  if (status === "approved")
    return (
      <p className="muted">
        Acceso aprobado. Revisá los permisos efectivos antes de reducirlos.
      </p>
    );
  if (status === "needs_review" && !userKnown)
    return (
      <p className="notice">
        El resultado del envío no está confirmado. Reconciliá la cuenta en
        Supabase Auth antes de reenviar; la persona no se recreará.
      </p>
    );
  if (status === "sending")
    return (
      <form ref={ref} action={action}>
        <input type="hidden" name="requestId" value={id} />
        <p>Envío en curso o pendiente de confirmar.</p>
        <Button variant="outline" disabled={pending}>
          Comprobar estado sin reenviar
        </Button>
        {state.message && <p role="status">{state.message}</p>}
      </form>
    );
  return (
    <form
      ref={ref}
      action={action}
      className="editor-fields"
      onReset={(e) => e.preventDefault()}
      onSubmit={(e) => {
        if (!confirmed) {
          e.preventDefault();
          setConfirmed(true);
        }
      }}
    >
      <RequiredLegend />
      <input type="hidden" name="requestId" value={id} />
      {status === "draft" && (
        <div className="field">
          <label htmlFor={fieldId}>
            <RequiredLabel>Correo para invitar</RequiredLabel>
          </label>
          <input
            id={fieldId}
            name="email"
            disabled={pending}
            type="email"
            required
            maxLength={254}
            value={value}
            {...attrs("email")}
            onChange={(e) => {
              setValue(e.target.value);
              setConfirmed(false);
            }}
          />
          {error("email")}
        </div>
      )}
      {confirmed ? (
        <section className="notice">
          <h4>
            Confirmar{" "}
            {status === "pending" ? "aprobación y vínculo" : "invitación"}
          </h4>
          <p>
            {summary} · {value}.{" "}
            {status === "pending"
              ? "Se vinculará esta persona y se agregará el perfil solicitado. Los permisos previos no se revocan."
              : "La cuenta seguirá pendiente. Solicitar el correo no confirma su entrega."}
          </p>
          <Button ref={reviewConfirm} type="submit" disabled={pending}>
            {pending
              ? "Procesando…"
              : status === "pending"
                ? "Aprobar perfil solicitado y vincular persona"
                : status === "needs_review"
                  ? "Reintentar registro sin reenviar"
                  : "Confirmar envío de invitación"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => setConfirmed(false)}
          >
            Cancelar
          </Button>
        </section>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled={pending || state.ok || (status === "draft" && !value)}
          ref={reviewTrigger}
          onClick={() => setConfirmed(true)}
        >
          {status === "pending"
            ? "Revisar aprobación…"
            : status === "needs_review"
              ? "Revisar recuperación…"
              : "Revisar invitación…"}
        </Button>
      )}
      {state.message && (
        <p
          tabIndex={-1}
          className={state.ok ? "form-message" : "form-message error"}
          role={state.ok ? "status" : "alert"}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
