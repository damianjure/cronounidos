"use client";
import { useState, useTransition } from "react";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import type { FormResult } from "@/lib/ux-forms";

// A server-action form that keeps its fields when the action answers with a
// mistake. A native `action` makes React reset the form once it settles, which
// threw away what the person had typed (acta L1566); this submits by hand, so
// the fields stay as they were and the message shows above them. Success is a
// redirect from the action, which leaves the page as usual. While it works the
// fieldset is disabled, so a double tap cannot send twice.
export function ActionForm({
  action,
  className,
  children,
}: {
  action: (previous: FormResult, form: FormData) => Promise<FormResult>;
  className?: string;
  children: React.ReactNode;
}) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <form
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        // The submitter's own name/value (a named button) is part of the form.
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const data = new FormData(
          event.currentTarget,
          submitter instanceof HTMLElement ? submitter : null,
        );
        startTransition(async () => {
          try {
            const result = await action({ message: "" }, data);
            setMessage(result.message);
          } catch (error) {
            // A redirect from the action is how success leaves the page: let it through.
            if (isRedirectError(error)) throw error;
            setMessage(
              "No se pudo enviar. Revisá tu conexión e intentá de nuevo.",
            );
          }
        });
      }}
    >
      {message && (
        <p className="form-message error" role="alert">
          {message}
        </p>
      )}
      {/* display: contents keeps the form's own layout around the fields. */}
      <fieldset disabled={pending} style={{ display: "contents" }}>
        {children}
      </fieldset>
    </form>
  );
}
