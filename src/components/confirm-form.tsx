"use client";
import { useMemo } from "react";
import {
  useConfirm,
  type ConfirmOptions,
} from "@/components/ui/confirm-dialog";
import { createConfirmSubmit } from "@/lib/confirm-submit";

// A server-action form that asks first; the submit logic lives in
// createConfirmSubmit so it can be tested without a DOM.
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
  const { title, description, confirmLabel, cancelLabel } = options;
  const onSubmit = useMemo(
    () =>
      createConfirmSubmit(confirm, {
        title,
        description,
        confirmLabel,
        cancelLabel,
      }),
    [confirm, title, description, confirmLabel, cancelLabel],
  );
  return (
    <>
      <form
        action={action}
        className={className}
        onSubmit={(event) =>
          void onSubmit({
            preventDefault: () => event.preventDefault(),
            currentTarget: event.currentTarget,
            nativeEvent: event.nativeEvent as SubmitEvent,
          })
        }
      >
        {children}
      </form>
      {dialog}
    </>
  );
}
