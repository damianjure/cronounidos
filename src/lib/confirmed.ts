/**
 * T1: a destructive server action only runs when the form says the person said
 * yes. ConfirmForm sets this field after the dialog is accepted; without
 * JavaScript (or before hydration) the form arrives without it and the action
 * refuses, so no one-tap delete can slip through.
 */
export const CONFIRMED_FIELD = "confirmed";
export const isConfirmed = (form: FormData) =>
  form.get(CONFIRMED_FIELD) === "1";
