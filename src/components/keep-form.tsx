"use client";

import {
  useActionState,
  useEffect,
  useRef,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from "react";

export type FormResult = { message: string };

/**
 * A form whose server action may answer with an error instead of redirecting:
 * the panel stays open, what was typed stays, and the error is shown in it.
 */
export function KeepForm({
  action,
  formRef,
  className,
  onSubmit,
  children,
}: {
  action: (form: FormData) => Promise<FormResult | void> | void;
  /** For a caller that also needs the form element. */
  formRef?: RefObject<HTMLFormElement | null>;
  className?: string;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  const failed = useRef(false);
  const own = useRef<HTMLFormElement>(null);
  const ref = formRef ?? own;
  const [state, submit] = useActionState(
    async (_: FormResult, form: FormData) => {
      failed.current = false;
      const result = (await action(form)) ?? { message: "" };
      failed.current = Boolean(result.message);
      return result;
    },
    { message: "" },
  );
  const alert = useRef<HTMLParagraphElement>(null);
  // Refused: what was typed is still unsaved, so the leave warning comes back,
  // and the reason goes to the middle: at the end it hid under the bottom bar.
  useEffect(() => {
    if (!state.message) return;
    ref.current?.dispatchEvent(new Event("input", { bubbles: true }));
    alert.current?.focus({ preventScroll: true });
    alert.current?.scrollIntoView({ block: "center" });
  }, [state, ref]);
  return (
    <form
      ref={ref}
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
        <p
          ref={alert}
          className="form-message error"
          role="alert"
          tabIndex={-1}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
