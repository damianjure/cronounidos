"use client";
import { useCallback, useId, useRef, useState } from "react";
import { AlertDialog } from "radix-ui";
import { REASON_MAX_LENGTH, REASON_MIN_LENGTH } from "@/lib/reason-length";
import { Button } from "@/components/ui/button";
import { resolveCancelLabel } from "@/components/ui/confirm-dialog";
import { useBackDismiss } from "@/components/ui/use-back-dismiss";
import { leave } from "@/lib/motion";
export type ReasonOptions = {
  title: string;
  description: string;
  confirmLabel: string;
  /** Defaults to «Cancelar». */
  cancelLabel?: string;
  // Accepted length of the reason; defaults to 3–300 characters.
  minLength?: number;
  maxLength?: number;
};
// Asks for a short reason; resolves null when cancelled.
export function useReasonPrompt() {
  const [options, setOptions] = useState<ReasonOptions | null>(null);
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const resolver = useRef<((value: string | null) => void) | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  // A modal <dialog> (the mobile sheet) covers everything outside it, so the
  // prompt has to be drawn inside the one it was asked from.
  const [host, setHost] = useState<HTMLElement | null>(null);
  const fieldId = useId();
  const content = useRef<HTMLDivElement>(null);
  const settle = useCallback((value: string | null) => {
    leave(content.current);
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  }, []);
  const { retire } = useBackDismiss(Boolean(options), () => settle(null));
  const ask = useCallback(
    (next: ReasonOptions) =>
      new Promise<string | null>((resolve) => {
        resolver.current?.(null);
        resolver.current = resolve;
        opener.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        setHost(opener.current?.closest("dialog") ?? null);
        setText("");
        setInvalid(false);
        setOptions(next);
      }),
    [],
  );
  const min = options?.minLength ?? REASON_MIN_LENGTH;
  const max = options?.maxLength ?? REASON_MAX_LENGTH;
  const dialog = (
    <AlertDialog.Root
      open={Boolean(options)}
      onOpenChange={(open) => {
        if (!open) settle(null);
      }}
    >
      <AlertDialog.Portal container={host ?? undefined}>
        <AlertDialog.Overlay className="confirm-overlay" />
        <AlertDialog.Content
          ref={content}
          className="confirm-dialog"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener.current?.focus();
            opener.current = null;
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
            maxLength={max}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${fieldId}-error` : undefined}
            onChange={(event) => setText(event.target.value)}
          />
          {invalid && (
            <p id={`${fieldId}-error`} className="error" role="alert">
              {reasonRangeMessage(min, max)}
            </p>
          )}
          <div className="confirm-actions">
            <AlertDialog.Cancel asChild>
              <Button variant="outline">
                {resolveCancelLabel(options?.cancelLabel)}
              </Button>
            </AlertDialog.Cancel>
            <Button
              onClick={async () => {
                const reason = text.trim();
                if (reason.length < min || reason.length > max) {
                  setInvalid(true);
                  return;
                }
                await retire();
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

export function reasonRangeMessage(min: number, max: number) {
  return min <= 1
    ? `Escribí un motivo de hasta ${max} caracteres.`
    : `Escribí un motivo de ${min} a ${max} caracteres.`;
}
