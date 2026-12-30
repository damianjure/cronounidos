"use client";
import { useMemo, useSyncExternalStore } from "react";
import {
  useConfirm,
  type ConfirmOptions,
} from "@/components/ui/confirm-dialog";
import { KeepForm } from "@/components/keep-form";
import { createConfirmSubmit } from "@/lib/confirm-submit";
import { CONFIRMED_FIELD } from "@/lib/confirmed";

const subscribeNothing = () => () => {};

// T1: the dialog's yes is what sets `confirmed=1`; the server action checks it.
function markConfirmed(form: unknown, value: string) {
  const field = (form as HTMLFormElement).elements?.namedItem(CONFIRMED_FIELD);
  if (field instanceof HTMLInputElement) field.value = value;
}

// A server-action form that asks first; the submit logic lives in
// createConfirmSubmit so it can be tested without a DOM. A send that fails is
// answered in the form (KeepForm): what was typed stays.
export function ConfirmForm({
  action,
  confirm: options,
  children,
  className,
}: {
  action: (form: FormData) => void | Promise<void>;
  confirm: Pick<ConfirmOptions, "title" | "confirmLabel" | "destructive"> & {
    description?: string;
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
  const { title, description, confirmLabel, cancelLabel, destructive } =
    options;
  const onSubmit = useMemo(
    () =>
      createConfirmSubmit(
        confirm,
        { title, description, confirmLabel, cancelLabel, destructive },
        markConfirmed,
      ),
    [confirm, title, description, confirmLabel, cancelLabel, destructive],
  );
  return (
    <>
      <KeepForm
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
        <fieldset
          className="confirm-fieldset"
          disabled={!ready}
          aria-describedby={ready ? undefined : "confirm-preparing"}
        >
          <input type="hidden" name={CONFIRMED_FIELD} defaultValue="" />
          {children}
        </fieldset>
      </KeepForm>
      {!ready && (
        <p className="muted" id="confirm-preparing" role="status">
          Preparando el botón… un segundo.
        </p>
      )}
      {dialog}
    </>
  );
}
