"use client";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import type { FormResult } from "@/components/keep-form";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { STAY } from "@/lib/stay-form";

/** Forms whose person already chose to go on and lose the rest. */
const accepted = new WeakSet<HTMLFormElement>();

/**
 * For forms that share a screen. Knows whether this one has something typed
 * (`data-typed`) and, while it does, asks before any other form that would
 * reload the screen. A form that saves in place (`inPlace`) is never asked
 * about: it leaves the others as they are.
 */
export function useTypedForm(inPlace: boolean) {
  // Known from the first thing typed; before that there is nothing to look after.
  const own = useRef<HTMLFormElement>(null);
  const [typed, setTyped] = useState(false);
  const [dialog, confirm] = useConfirm();
  useEffect(() => {
    if (!typed) return;
    const ask = async (event: SubmitEvent) => {
      const other = event.target;
      if (
        !(other instanceof HTMLFormElement) ||
        other === own.current ||
        other.dataset.inPlace !== undefined ||
        accepted.has(other)
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const submitter = event.submitter;
      const goOn = await confirm({
        title: "¿Seguir sin guardar?",
        description:
          "Lo que escribiste en otra parte de esta pantalla se pierde.",
        confirmLabel: "Seguir sin guardar",
        discards: true,
        cancelLabel: "Seguir editando",
      });
      if (!goOn || !other.isConnected) return;
      accepted.add(other);
      other.requestSubmit(submitter);
    };
    document.addEventListener("submit", ask, true);
    return () => document.removeEventListener("submit", ask, true);
  }, [typed, confirm]);
  return {
    dialog,
    typed,
    clear: () => setTyped(false),
    /** What the action needs to know: is there something typed elsewhere? */
    stay: (form: FormData) => {
      const others = [
        ...document.querySelectorAll<HTMLFormElement>("form[data-typed]"),
      ].some((other) => other !== own.current);
      form.set(STAY, others ? "all" : "errors");
      return form;
    },
    attrs: {
      "data-typed": typed || undefined,
      "data-in-place": inPlace || undefined,
      onInput: (event: FormEvent<HTMLFormElement>) => {
        own.current = event.currentTarget;
        setTyped(true);
      },
      // Pills and «Quitar» change the form without an input event.
      onClick: (event: MouseEvent<HTMLFormElement>) => {
        if (
          !(event.target instanceof Element) ||
          !event.target.closest('button[type="button"]')
        )
          return;
        own.current = event.currentTarget;
        setTyped(true);
      },
    },
  };
}

/**
 * A form that shares the screen with others. With `savedText` its action must
 * honour `STAY` (src/lib/stay-form.ts): it answers here, and the others keep
 * what was typed. Without it, the form is only looked after.
 */
export function SideForm({
  action,
  savedText,
  className,
  children,
  ...rest
}: {
  action: (form: FormData) => Promise<FormResult | void> | void;
  savedText?: string;
  className?: string;
  children: ReactNode;
} & { [key: `data-${string}`]: string }) {
  const { dialog, typed, clear, stay, attrs } = useTypedForm(
    Boolean(savedText),
  );
  const [state, submit] = useActionState(
    async (_: { message: string; saved: boolean }, form: FormData) => {
      const { message } = await keepOnFailure<FormResult>(
        async () =>
          (await action(savedText ? stay(form) : form)) ?? { message: "" },
      )({ message: "" }, form);
      if (!message) clear();
      return { message, saved: !message };
    },
    { message: "", saved: false },
  );
  return (
    <form
      {...rest}
      {...attrs}
      action={submit}
      className={className}
      // React empties a form after its action; what is typed is what is saved.
      onReset={(event) => event.preventDefault()}
    >
      {children}
      {state.message && (
        <p className="form-message error" role="alert">
          {state.message}
        </p>
      )}
      {savedText && state.saved && !typed && (
        <p className="muted" role="status">
          {savedText}
        </p>
      )}
      {dialog}
    </form>
  );
}
