"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { useActionState } from "react";
import { saveMyMessage } from "@/app/(interno)/cronograma/[id]/ver/actions";
import { useFormFeedback } from "@/components/form-feedback";
import { Button } from "@/components/ui/button";
import type { MyMessage as Message } from "@/lib/my-message";
import type { FormResult } from "@/lib/ux-forms";

/** «Tu mensaje»: who preaches edits its title and slides, from the meeting. */
export function MyMessage({
  meetingId,
  message,
}: {
  meetingId: string;
  message: Message;
}) {
  const [state, action, pending] = useActionState(
    keepOnFailure(saveMyMessage),
    {
      message: "",
    } as FormResult,
  );
  const { ref, attrs, error } = useFormFeedback(state);
  return (
    <details className="fold-row">
      <summary>
        <strong>Tu mensaje</strong>
        <small>
          {message.title}
          {!message.slidesUrl && " · sin diapositivas"}
        </small>
      </summary>
      {message.locked ? (
        <p className="muted">
          Este mensaje también está en otra reunión que no podés cambiar. Pedile
          el cambio a Coordinación.
        </p>
      ) : (
        <form
          ref={ref}
          action={action}
          className="editor-fields"
          // React resets a form after its action: a refused save lost the text.
          onReset={(event) => event.preventDefault()}
        >
          <input type="hidden" name="meetingId" value={meetingId} />
          <input type="hidden" name="messageId" value={message.id} />
          <label className="field">
            Título
            <input
              name="title"
              maxLength={200}
              required
              defaultValue={message.title}
              {...attrs("title")}
            />
            {error("title")}
          </label>
          <label className="field">
            Diapositivas (Canva u otro enlace)
            <input
              type="url"
              inputMode="url"
              name="slidesUrl"
              maxLength={2048}
              placeholder="https://www.canva.com/design/…"
              defaultValue={message.slidesUrl ?? ""}
              {...attrs("slidesUrl")}
            />
            {error("slidesUrl")}
          </label>
          {state.message && (
            <p
              className={`form-message ${state.ok ? "" : "error"}`}
              role={state.ok ? "status" : "alert"}
              tabIndex={-1}
            >
              {state.message}
            </p>
          )}
          <Button type="submit" variant="outline" disabled={pending}>
            {pending ? "Guardando…" : "Guardar mensaje"}
          </Button>
        </form>
      )}
    </details>
  );
}
