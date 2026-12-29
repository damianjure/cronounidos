"use client";
import type { ReactNode } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { useBackDismiss } from "@/components/ui/use-back-dismiss";

// Sheet for the actions of the ⋮ menu (message, indication, hand-over, ...).
// Radix Dialog gives focus trap and Escape; the system Back closes it too.
export function LiveDialog({
  open,
  title,
  description,
  onClose,
  closeButton = true,
  host,
  children,
}: {
  open: boolean;
  title: string;
  /** A sentence, or a list when there are several facts. */
  description?: ReactNode;
  onClose: () => void;
  /** False when the dialog is a question with its own «Volver». */
  closeButton?: boolean;
  /** The stage view when it is open: outside it, this would stay behind. */
  host?: HTMLElement | null;
  children: ReactNode;
}) {
  const { retire } = useBackDismiss(open, onClose);
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) void retire().then(onClose);
      }}
    >
      <Dialog.Portal container={host ?? undefined}>
        <Dialog.Overlay className="confirm-overlay" />
        <Dialog.Content className="confirm-dialog live-dialog">
          <div className="live-dialog-head">
            <Dialog.Title>{title}</Dialog.Title>
            {closeButton && (
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Cerrar"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </Dialog.Close>
            )}
          </div>
          {description && typeof description !== "string" ? (
            <Dialog.Description asChild>
              <div>{description}</div>
            </Dialog.Description>
          ) : description ? (
            <Dialog.Description>{description}</Dialog.Description>
          ) : (
            <Dialog.Description className="visually-hidden">
              {title}
            </Dialog.Description>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
