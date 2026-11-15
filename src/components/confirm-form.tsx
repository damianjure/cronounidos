"use client";
import { useMemo, useSyncExternalStore } from "react";
import {
  useConfirm,
  type ConfirmOptions,
} from "@/components/ui/confirm-dialog";
import { createConfirmSubmit } from "@/lib/confirm-submit";

const subscribeNothing = () => () => {};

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
  // Server HTML ships disabled: a tap before hydration would submit the form
  // with no dialog. The client snapshot is true, so it enables once hydrated.
  const ready = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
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
        <fieldset className="confirm-fieldset" disabled={!ready}>
          {children}
        </fieldset>
      </form>
      {dialog}
    </>
  );
}
