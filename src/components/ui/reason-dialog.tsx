"use client";
import { useCallback, useId, useRef, useState } from "react";
import { AlertDialog } from "radix-ui";
import { Button } from "@/components/ui/button";
export type ReasonOptions = {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
};
// Asks for a short reason (3–300 characters); resolves null when cancelled.
export function useReasonPrompt() {
  const [options, setOptions] = useState<ReasonOptions | null>(null);
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const resolver = useRef<((value: string | null) => void) | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const fieldId = useId();
  const settle = useCallback((value: string | null) => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  }, []);
  const ask = useCallback(
    (next: ReasonOptions) =>
      new Promise<string | null>((resolve) => {
        resolver.current?.(null);
        resolver.current = resolve;
        opener.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        setText("");
        setInvalid(false);
        setOptions(next);
      }),
    [],
  );
  const dialog = (
    <AlertDialog.Root
      open={Boolean(options)}
      onOpenChange={(open) => {
        if (!open) settle(null);
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="confirm-overlay" />
        <AlertDialog.Content
          className="confirm-dialog"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener.current?.focus();
          }}
        >
          <AlertDialog.Title>{options?.title}</AlertDialog.Title>
          <AlertDialog.Description>
            {options?.description}
          </AlertDialog.Description>
          <label className="field" htmlFor={fieldId}>
            Motivo
          </label>
          <textarea
            id={fieldId}
            className="reason-input"
            value={text}
            maxLength={300}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${fieldId}-error` : undefined}
            onChange={(event) => setText(event.target.value)}
          />
          {invalid && (
            <p id={`${fieldId}-error`} className="error" role="alert">
              Escribí un motivo de 3 a 300 caracteres.
            </p>
          )}
          <div className="confirm-actions">
            <AlertDialog.Cancel asChild>
              <Button variant="outline">{options?.cancelLabel}</Button>
            </AlertDialog.Cancel>
            <Button
              onClick={() => {
                const reason = text.trim();
                if (reason.length < 3 || reason.length > 300) {
                  setInvalid(true);
                  return;
                }
                settle(reason);
              }}
            >
              {options?.confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
  return [dialog, ask] as const;
}
