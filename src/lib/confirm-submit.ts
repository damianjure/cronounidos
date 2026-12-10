type ConfirmText = {
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
};

type SubmitLike = {
  preventDefault: () => void;
  currentTarget: { requestSubmit: (submitter?: never) => void };
  nativeEvent: { submitter?: unknown };
};
// Sets the form's `confirmed` field ("1" once the person said yes, "" after).
type Mark = (form: SubmitLike["currentTarget"], value: string) => void;

// Submit handler for a form that asks first. The first submit is held back,
// the dialog names the action and what it costs, and only a yes sends the same
// form again (so the SubmitButton keeps its pending state and the action is the
// one the form already used). The resubmit is synchronous, so a flag lets it
// through exactly once.
export function createConfirmSubmit(
  confirm: (options: ConfirmText & { cancelLabel: string }) => Promise<boolean>,
  options: ConfirmText,
  mark?: Mark,
) {
  let approved = false;
  return async (event: SubmitLike) => {
    if (approved) {
      approved = false;
      return;
    }
    event.preventDefault();
    const form = event.currentTarget;
    const submitter = event.nativeEvent.submitter ?? undefined;
    const ok = await confirm({ cancelLabel: "Cancelar", ...options });
    if (!ok) return;
    approved = true;
    mark?.(form, "1");
    try {
      form.requestSubmit(submitter as never);
    } finally {
      // If the browser refused to submit (validation), the next try must ask
      // again instead of skipping the dialog.
      approved = false;
      mark?.(form, "");
    }
  };
}
