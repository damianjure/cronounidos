"use client";

import { useActionState, useRef, type FormEvent, type ReactNode } from "react";

export type FormResult = { message: string };

/**
 * A form whose server action may answer with an error instead of redirecting:
 * the panel stays open, what was typed stays, and the error is shown in it.
 */
export function KeepForm({
  action,
  className,
  onSubmit,
  children,
}: {
  action: (form: FormData) => Promise<FormResult | void> | void;
  className?: string;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  const failed = useRef(false);
  const [state, submit] = useActionState(
    async (_: FormResult, form: FormData) => {
      failed.current = false;
      const result = (await action(form)) ?? { message: "" };
      failed.current = Boolean(result.message);
      return result;
    },
    { message: "" },
  );
  return (
    <form
      action={submit}
      className={className}
      onSubmit={onSubmit}
      // React empties a form after its action; not when it was refused.
      onReset={(event) => {
        if (failed.current) event.preventDefault();
      }}
    >
      {children}
      {state.message && (
        <p className="form-message error" role="alert">
          {state.message}
        </p>
      )}
    </form>
  );
}
