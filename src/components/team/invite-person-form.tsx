"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { useActionState, useId } from "react";
import { inviteProgramAccess } from "@/app/(interno)/personas/invitaciones-actions";
import { useFormFeedback } from "@/components/form-feedback";
import { Button } from "@/components/ui/button";
import type { InvitationResult } from "@/lib/invitations";

/** Invites by email someone already on the team list: only asks the email. */
export function InvitePersonForm({
  team,
  person,
  secondary = false,
  onInvited,
}: {
  team: string;
  person: string;
  /** True when it is not the main action of what is open. */
  secondary?: boolean;
  onInvited?: (email: string, result: InvitationResult) => void;
}) {
  const id = useId();
  const [state, action, pending] = useActionState(
    keepOnFailure(async (previous: InvitationResult, form: FormData) => {
      const result = await inviteProgramAccess(previous, form);
      if (result.ok) onInvited?.(String(form.get("email")).trim(), result);
      return result;
    }),
    { message: "" },
  );
  const { ref, attrs, error } = useFormFeedback(state);
  return (
    <form
      ref={ref}
      action={action}
      className="stack add-form"
      onReset={(event) => {
        // React resets a form after its action: a refusal keeps what was typed.
        if (state.message && !state.ok) event.preventDefault();
      }}
    >
      <input type="hidden" name="person" value={person} />
      <input type="hidden" name="access" value={`collaborator:${team}`} />
      <div className="field">
        <label htmlFor={`${id}-email`}>Correo</label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="off"
          enterKeyHint="send"
          spellCheck={false}
          required
          maxLength={254}
          {...attrs("email")}
        />
        {error("email")}
      </div>
      <p className="muted">Entra como Integrante.</p>
      {state.message && (
        <p
          tabIndex={-1}
          className={state.ok ? "form-message" : "form-message error"}
          role={state.ok ? "status" : "alert"}
        >
          {state.message}
        </p>
      )}
      <Button
        type="submit"
        variant={secondary ? "outline" : "default"}
        disabled={pending}
      >
        {pending ? "Invitando…" : "Invitar"}
      </Button>
    </form>
  );
}
