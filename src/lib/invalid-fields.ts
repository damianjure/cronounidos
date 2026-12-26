type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const MISSING = "Completá este campo.";
let count = 0;

const isField = (target: EventTarget | null): target is Field =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLSelectElement ||
  target instanceof HTMLTextAreaElement;

/** The options of a radio group answer as one field; any other is on its own. */
function groupOf(field: Field): Field[] {
  if (field.type !== "radio" || !field.name) return [field];
  return [
    ...document.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
  ].filter((radio) => radio.name === field.name && radio.form === field.form);
}

function clearError(field: Field) {
  const id = field.dataset.errorId;
  if (!id) return;
  document.getElementById(id)?.remove();
  delete field.dataset.errorId;
  field.removeAttribute("aria-invalid");
  const rest = (field.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter((other) => other && other !== id)
    .join(" ");
  if (rest) field.setAttribute("aria-describedby", rest);
  else field.removeAttribute("aria-describedby");
}

function clearInside(root: ParentNode) {
  root.querySelectorAll<Field>("[data-error-id]").forEach(clearError);
}

function markError(field: Field, message: string) {
  const group = groupOf(field);
  const marked = group.find((one) => one.dataset.errorId);
  if (marked) {
    const shown = document.getElementById(marked.dataset.errorId ?? "");
    if (shown) shown.textContent = message;
    return;
  }
  // The screen already says what is wrong here (the server's answer).
  if (field.getAttribute("aria-invalid") === "true") return;
  const error = document.createElement("span");
  error.className = "field-error";
  error.id = `field-error-${++count}`;
  error.textContent = message;
  if (field.type === "checkbox" || field.type === "radio") {
    // The label is a row (box, text): the message goes under it.
    const last = group[group.length - 1];
    (last.closest("label") ?? last).after(error);
  } else {
    const box = field.closest("label, .field");
    if (box) box.append(error);
    else field.after(error);
  }
  field.dataset.errorId = error.id;
  field.setAttribute("aria-invalid", "true");
  field.setAttribute(
    "aria-describedby",
    [field.getAttribute("aria-describedby"), error.id]
      .filter(Boolean)
      .join(" "),
  );
}

function goTo(field: Field) {
  for (
    let fold = field.closest("details");
    fold;
    fold = fold.parentElement?.closest("details") ?? null
  )
    fold.open = true;
  field.focus();
}

/** The app's message under a field that the screen itself found wrong. */
export function showFieldError(field: Field, message: string) {
  markError(field, message);
  goTo(field);
}

/**
 * Every form of the app: what the browser would say in its own bubble (one
 * field at a time, in the phone's language) is said under each field, with the
 * app's words, and the first one gets the focus. It goes away while the person
 * fixes it, and when the form resets or its sheet closes.
 */
export function watchInvalidFields() {
  let focused = false;
  const onInvalid = (event: Event) => {
    const field = event.target;
    // A form with `noValidate` shows its own errors.
    if (!isField(field) || field.form?.noValidate) return;
    event.preventDefault();
    markError(
      field,
      field.validity.valueMissing ? MISSING : field.validationMessage,
    );
    // One try to send reports all its fields in a row: only the first is shown.
    if (focused) return;
    focused = true;
    setTimeout(() => {
      focused = false;
    });
    goTo(field);
  };
  const onInput = (event: Event) => {
    if (isField(event.target)) groupOf(event.target).forEach(clearError);
  };
  const onReset = (event: Event) => {
    if (event.target instanceof HTMLFormElement) clearInside(event.target);
  };
  const onClose = (event: Event) => {
    const box = event.target;
    if (
      (box instanceof HTMLDialogElement || box instanceof HTMLDetailsElement) &&
      !box.open
    )
      clearInside(box);
  };
  const listeners = [
    ["invalid", onInvalid],
    ["input", onInput],
    ["change", onInput],
    ["reset", onReset],
    ["close", onClose],
    ["toggle", onClose],
  ] as const;
  for (const [type, listener] of listeners)
    document.addEventListener(type, listener, true);
  return () => {
    for (const [type, listener] of listeners)
      document.removeEventListener(type, listener, true);
  };
}
