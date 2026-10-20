"use client";
import { useEffect, useId, useRef } from "react";
import type { FormResult } from "@/lib/ux-forms";
export function useFormFeedback(state: FormResult) {
  const ref = useRef<HTMLFormElement>(null);
  const id = useId();
  useEffect(() => {
    if (state.message && !state.ok) {
      const target =
        ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
        ref.current?.querySelector<HTMLElement>('[role="alert"]');
      target?.focus();
    }
  }, [state]);
  return {
    ref,
    attrs: (name: string) => ({
      "aria-invalid": state.fieldErrors?.[name] ? true : undefined,
      "aria-describedby": state.fieldErrors?.[name]
        ? `${id}-${name}`
        : undefined,
    }),
    error: (name: string) =>
      state.fieldErrors?.[name] ? (
        <span className="field-error" id={`${id}-${name}`}>
          {state.fieldErrors[name]}
        </span>
      ) : null,
  };
}
