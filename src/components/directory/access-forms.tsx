"use client";
import { ConfirmForm } from "@/components/confirm-form";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useReviewFocus } from "@/components/use-review-focus";
import { useActionState, useState, useId } from "react";
import {
  sendDirectoryRequest,
  approveDirectoryRequest,
  cancelDirectoryInvitation,
  renewDirectoryInvitation,
} from "@/app/(interno)/administracion/inline-actions";
import { Button } from "@/components/ui/button";
import { useFormFeedback } from "@/components/form-feedback";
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
    keepOnFailure(
      status === "pending" ? approveDirectoryRequest : sendDirectoryRequest,
    ),
    { message: "" },
  );
  const { ref, attrs, error } = useFormFeedback(state);
  const fieldId = useId();
  const steps = <InviteSteps status={status} />;
  if (status === "cancelled")
    return (
      <p className="muted">Invitación cancelada: ya no habilita a nadie.</p>
    );
  if (status === "approved") return <>{steps}</>;
  if (status === "needs_review" && !userKnown)
    return (
      <p className="notice">
        No sabemos si salió el correo. Avisá a Admin antes de reenviar.
      </p>
    );
  if (status === "sending")
    return (
      <form ref={ref} action={action}>
        {steps}
        <input type="hidden" name="requestId" value={id} />
        <p>Envío en curso o pendiente de confirmar.</p>
        <Button variant="outline" disabled={pending}>
          Ver si salió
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
      {status === "draft" && <RequiredLegend />}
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
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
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
              ? "Queda unida a esta ficha. No pierde permisos que ya tenga."
              : status === "needs_review"
                ? "Se registra el acceso sin enviar otro correo."
                : "Le va a llegar un correo para entrar."}
          </p>
          <Button ref={reviewConfirm} type="submit" disabled={pending}>
            {pending
              ? "Procesando…"
              : status === "pending"
                ? "Aprobar acceso"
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
      <ConfirmForm
        action={cancel}
        confirm={{
          title: "¿Cancelar la invitación?",
          description: "Deja de servir. Para sumarla, hay que mandar otra.",
          confirmLabel: "Cancelar invitación",
          cancelLabel: "Volver",
          destructive: true,
        }}
      >
        <input type="hidden" name="requestId" value={id} />
        <Button
          type="submit"
          variant="outline"
          disabled={renewing || cancelling}
        >
          Cancelar invitación
        </Button>
      </ConfirmForm>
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
