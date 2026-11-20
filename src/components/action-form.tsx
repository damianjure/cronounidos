"use client";
import { useState, useTransition } from "react";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import type { FormResult } from "@/lib/ux-forms";

type Action = (previous: FormResult, form: FormData) => Promise<FormResult>;

// Submits a server action by hand. A native `action` makes React reset the
// form once it settles, which emptied typed fields and unticked checkboxes the
// action had not touched (acta L1566, F1-05, F1-07); here nothing is reset
// unless `resetOnOk` asks for it after a successful answer. A redirect from the
// action is how success leaves the page: it is let through.
export function useHandSubmit(
  action: Action,
  { resetOnOk = false }: { resetOnOk?: boolean } = {},
) {
  const [state, setState] = useState<FormResult>({ message: "" });
  const [pending, startTransition] = useTransition();
  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    // The submitter's own name/value (a named button) is part of the form.
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(
      form,
      submitter instanceof HTMLElement ? submitter : null,
    );
    startTransition(async () => {
      try {
        const result = await action(state, data);
        setState(result);
        if (result.ok && resetOnOk) form.reset();
      } catch (error) {
        if (isRedirectError(error)) throw error;
        setState({
          message: "No se pudo enviar. Revisá tu conexión e intentá de nuevo.",
        });
      }
    });
  };
  return { state, pending, onSubmit };
}

// A server-action form that keeps its fields when the action answers with a
// mistake (see useHandSubmit). The message shows above the fields; while it
// works the fieldset is disabled, so a double tap cannot send twice.
export function ActionForm({
  action,
  className,
  children,
}: {
  action: Action;
  className?: string;
  children: React.ReactNode;
}) {
  const { state, pending, onSubmit } = useHandSubmit(action);
  return (
    <form className={className} onSubmit={onSubmit}>
      {state.message && (
        <p className="form-message error" role="alert">
          {state.message}
        </p>
      )}
      {/* display: contents keeps the form's own layout around the fields. */}
      <fieldset disabled={pending} style={{ display: "contents" }}>
        {children}
      </fieldset>
    </form>
  );
}
