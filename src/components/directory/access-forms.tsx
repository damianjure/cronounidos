"use client";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useReviewFocus } from "@/components/use-review-focus";
import { useActionState, useState, useId } from "react";
import {
  provisionAccountInline,
  sendDirectoryRequest,
  approveDirectoryRequest,
  cancelDirectoryInvitation,
  renewDirectoryInvitation,
} from "@/app/(interno)/administracion/inline-actions";
import { Button } from "@/components/ui/button";
import { useFormFeedback } from "@/components/form-feedback";
/** Lámina 5A: qué pasa al enviar, antes de enviar (dos rutas de ingreso). */
function WhatWillHappen() {
  return (
    <section className="invite-what" aria-label="Qué va a pasar">
      <h3>Qué va a pasar</h3>
      <p>
        Le llega un correo. Si entra con Google, los accesos quedan activos al
        ingresar. Si usa correo y contraseña, recibe un segundo correo para
        activar la cuenta.
      </p>
    </section>
  );
}
const INVITE_STEPS: { key: string; label: string }[] = [
  { key: "sent", label: "Invitación enviada" },
  { key: "activate", label: "Esperando que active su cuenta" },
  { key: "approved", label: "Acceso aprobado" },
];
/** Lámina 5B: la invitación como pasos con ícono y texto. */
function InviteSteps({ status }: { status: string }) {
  const at =
    status === "approved"
      ? 2
      : status === "pending" || status === "needs_review"
        ? 1
        : status === "sending"
          ? 0
          : -1;
  if (at < 0) return null;
  return (
    <ol className="invite-steps" aria-label="Estado de la invitación">
      {INVITE_STEPS.map((step, i) => (
        <li
          key={step.key}
          data-state={i < at ? "done" : i === at ? "now" : "todo"}
        >
          <span aria-hidden="true">
            {i < at || (i === at && at === 2) ? "✓" : i + 1}
          </span>
          {step.label}
        </li>
      ))}
    </ol>
  );
}
export function ProvisionAccountForm() {
  const id = useId();
  const [values, setValues] = useState({ displayName: "", email: "" });
  const [confirm, setConfirm] = useState(false);
  const { trigger: reviewTrigger, confirm: reviewConfirm } =
    useReviewFocus(confirm);
  const [state, action, pending] = useActionState(provisionAccountInline, {
    message: "",
  });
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
      {!state.ok && !state.uncertain && !state.userId && !confirm && (
        <WhatWillHappen />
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
              {values.email} · Se solicitará un correo de invitación. La persona
              elige su propia contraseña. No se aprueba ni vincula una persona
              automáticamente.
            </p>
            <div className="toolbar">
              <Button ref={reviewConfirm} type="submit" disabled={pending}>
                {pending ? "Procesando…" : "Confirmar invitación"}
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
            Revisar invitación…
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
  const steps = <InviteSteps status={status} />;
  if (status === "cancelled")
    return (
      <p className="muted">Invitación cancelada: ya no habilita a nadie.</p>
    );
  if (status === "approved")
    return (
      <>
        {steps}
        <p className="muted">
          Acceso aprobado. Revisá los permisos efectivos antes de reducirlos.
        </p>
      </>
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
        {steps}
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

// Cancel or renew a live invitation. Cancelling is final for that invitation
// (a new one has to be sent); renewing gives it 30 more days.
export function InvitationActions({ id }: { id: string }) {
  const [cancelState, cancel, cancelling] = useActionState(
    cancelDirectoryInvitation,
    { message: "" },
  );
  const [renewState, renew, renewing] = useActionState(
    renewDirectoryInvitation,
    { message: "" },
  );
  const message = cancelState.message || renewState.message;
  const ok = cancelState.message ? cancelState.ok : renewState.ok;
  return (
    <div className="toolbar">
      <form action={renew}>
        <input type="hidden" name="requestId" value={id} />
        <Button
          type="submit"
          variant="outline"
          disabled={renewing || cancelling}
        >
          Renovar 30 días
        </Button>
      </form>
      <form action={cancel}>
        <input type="hidden" name="requestId" value={id} />
        <Button
          type="submit"
          variant="outline"
          disabled={renewing || cancelling}
        >
          Cancelar invitación
        </Button>
      </form>
      {message && (
        <p
          role={ok ? "status" : "alert"}
          className={ok ? "form-message" : "form-message error"}
        >
          {message}
        </p>
      )}
    </div>
  );
}
