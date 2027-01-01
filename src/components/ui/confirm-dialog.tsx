"use client";
import { useCallback, useRef, useState } from "react";
import { AlertDialog } from "radix-ui";
import { Button } from "@/components/ui/button";
import { useBackDismiss } from "@/components/ui/use-back-dismiss";
import { leave } from "@/lib/motion";

/** Cancel button text; never empty, whatever the caller passed. */
export function resolveCancelLabel(label: string | undefined | null) {
  return label?.trim() ? label : "Cancelar";
}
/** Confirm-button handler. Radix composes it with `onOpenChange(false)` and
 *  skips that close when the event arrives prevented; preventing it before the
 *  first await keeps Radix from settling `false` while we wait for the history
 *  entry to retire. */
export async function confirmAction(
  event: { preventDefault: () => void },
  retire: () => Promise<unknown>,
  settle: (value: boolean) => void,
) {
  event.preventDefault();
  await retire();
  settle(true);
}
/** A sheet is a modal `<dialog>` in the browser's top layer: anything portaled
 *  to the body paints behind it and cannot be tapped. The confirmation goes
 *  inside the topmost open one; without a sheet, to the body as before. */
export function confirmHost(root: {
  querySelectorAll: (selector: string) => ArrayLike<HTMLElement>;
}) {
  const open = root.querySelectorAll?.("dialog[open]");
  return open?.length ? open[open.length - 1] : null;
}
/** Where something opened right now has to be drawn to stay on top. */
export function topLayerHost() {
  return typeof document === "undefined" ? null : confirmHost(document);
}
export type ConfirmOptions = {
  title: string;
  /** A sentence, or several blocks when the answer depends on reading them. */
  description?: React.ReactNode;
  /** Contenido extra bajo la descripción (p. ej. la tabla de qué cambia). */
  body?: React.ReactNode;
  confirmLabel: string;
  /** Red confirm button, for what cannot be taken back or signs the person out. */
  destructive?: boolean;
  /** Confirming loses what the person wrote: staying is the main button. */
  discards?: boolean;
  /** Defaults to «Cancelar». */
  cancelLabel?: string;
};
// Promise-based replacement for window.confirm with action-named buttons.
// Use it only where the caller can await: the synchronous back-gesture guards
// still need the native dialog; link interception cancels the click and awaits.
export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);
  // Radix returns focus to its Trigger; this dialog opens imperatively, so
  // focus goes back to whatever opened it.
  const opener = useRef<HTMLElement | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const settle = useCallback((value: boolean) => {
    leave(content.current);
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  }, []);
  const { retire } = useBackDismiss(Boolean(options), () => settle(false));
  const confirm = useCallback(
    (next: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        opener.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        setHost(topLayerHost());
        setOptions(next);
      }),
    [],
  );
  const dialog = (
    <AlertDialog.Root
      open={Boolean(options)}
      onOpenChange={(open) => {
        if (!open) settle(false);
      }}
    >
      <AlertDialog.Portal container={host ?? undefined}>
        <AlertDialog.Overlay className="confirm-overlay" />
        <AlertDialog.Content
          ref={content}
          className="confirm-dialog"
          // A sheet opened from the question is what Escape closes first.
          onEscapeKeyDown={(event) => {
            const sheet =
              content.current?.querySelector<HTMLDialogElement>("dialog[open]");
            if (!sheet) return;
            event.preventDefault();
            sheet.close();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener.current?.focus();
            opener.current = null;
          }}
        >
          <AlertDialog.Title>{options?.title}</AlertDialog.Title>
          {typeof options?.description === "string" && options.description ? (
            <AlertDialog.Description>
              {options.description}
            </AlertDialog.Description>
          ) : options?.description ? (
            <AlertDialog.Description asChild>
              <div className="confirm-blocks">{options.description}</div>
            </AlertDialog.Description>
          ) : (
            <AlertDialog.Description className="visually-hidden">
              {options?.title}
            </AlertDialog.Description>
          )}
          {options?.body}
          <div className="confirm-actions">
            <AlertDialog.Cancel asChild>
              <Button variant={options?.discards ? "default" : "outline"}>
                {resolveCancelLabel(options?.cancelLabel)}
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                variant={
                  options?.destructive
                    ? "danger"
                    : options?.discards
                      ? "outline"
                      : "default"
                }
                onClick={(event) => confirmAction(event, retire, settle)}
              >
                {options?.confirmLabel}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
  return [dialog, confirm] as const;
}
