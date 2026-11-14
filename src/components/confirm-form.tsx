"use client";
import { useRef } from "react";
import {
  useConfirm,
  type ConfirmOptions,
} from "@/components/ui/confirm-dialog";

// A server-action form that asks first. The first submit is held back, the
// dialog names the action and what it costs, and only a yes sends the form
// again (so the SubmitButton keeps its pending state and the action is the
// same one the form already used).
export function ConfirmForm({
  action,
  confirm: options,
  children,
  className,
}: {
  action: (form: FormData) => void | Promise<void>;
  confirm: Pick<ConfirmOptions, "title" | "description" | "confirmLabel"> & {
    cancelLabel?: string;
  };
  children: React.ReactNode;
  className?: string;
}) {
  const [dialog, confirm] = useConfirm();
  const approved = useRef(false);
  return (
    <>
      <form
        action={action}
        className={className}
        onSubmit={async (event) => {
          if (approved.current) {
            approved.current = false;
            return;
          }
          event.preventDefault();
          const form = event.currentTarget;
          const submitter =
            (event.nativeEvent as SubmitEvent).submitter ?? undefined;
          const ok = await confirm({ cancelLabel: "Cancelar", ...options });
          if (!ok) return;
          approved.current = true;
          try {
            form.requestSubmit(submitter as HTMLElement | undefined);
          } finally {
            // If the browser refused to submit (validation), the next try must
            // ask again instead of skipping the dialog.
            approved.current = false;
          }
        }}
      >
        {children}
      </form>
      {dialog}
    </>
  );
}
