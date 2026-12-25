"use client";
import { useRef, type FormEvent } from "react";

const formOf = (event: FormEvent) =>
  (event.target as HTMLElement).closest("form");

/**
 * Which forms of a sheet hold something typed and not sent: pass `listeners`
 * to DetailSheet, or spread them on the element that wraps the forms. A form that left the screen no
 * longer counts.
 */
export function useDirtyForms(onTyped?: () => void) {
  const forms = useRef(new Set<HTMLFormElement>());
  const typed = (event: FormEvent) => {
    const form = formOf(event);
    if (!form) return;
    forms.current.add(form);
    onTyped?.();
  };
  return {
    unsaved: () => [...forms.current].some((form) => form.isConnected),
    clear: () => forms.current.clear(),
    listeners: {
      onInput: typed,
      onChange: typed,
      onSubmit: (event: FormEvent) => {
        const form = formOf(event);
        if (form) forms.current.delete(form);
      },
    },
  };
}
