"use client";
import { useRef, type FormEvent } from "react";

const formOf = (event: FormEvent) =>
  (event.target as HTMLElement).closest("form");

/**
 * A sent form that was refused: it kept what was typed and says why. While it
 * saves (its button is disabled) nothing is known yet.
 */
const refused = (form: HTMLFormElement) =>
  !form.querySelector('[type="submit"]:disabled') &&
  Boolean(form.querySelector('[role="alert"]'));

/**
 * Which forms of a sheet hold something typed and not sent: pass `listeners`
 * to DetailSheet, or spread them on the element that wraps the forms. A form that left the screen no
 * longer counts, and a sent one only if its save failed.
 */
export function useDirtyForms(onTyped?: () => void) {
  const forms = useRef(new Set<HTMLFormElement>());
  const sent = useRef(new Set<HTMLFormElement>());
  const typed = (event: FormEvent) => {
    const form = formOf(event);
    if (!form) return;
    forms.current.add(form);
    onTyped?.();
  };
  return {
    unsaved: () =>
      [...forms.current].some((form) => form.isConnected) ||
      [...sent.current].some((form) => form.isConnected && refused(form)),
    clear: () => {
      forms.current.clear();
      sent.current.clear();
    },
    listeners: {
      onInput: typed,
      onChange: typed,
      onSubmit: (event: FormEvent) => {
        const form = formOf(event);
        if (form && forms.current.delete(form)) sent.current.add(form);
      },
    },
  };
}
