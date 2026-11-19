// State of the «Mostrar contraseña» box. It is view state only: the person
// toggles it, and an answer from the server action (ok or error) never moves
// it, so it cannot drift from what the fields show (F1-05). Typed passwords
// stay in uncontrolled inputs / local state, never in the action result.
export type PasswordVisibility = boolean;
export type PasswordVisibilityEvent =
  { type: "toggle"; checked: boolean } | { type: "answer"; ok: boolean };

export function passwordVisibility(
  state: PasswordVisibility,
  event: PasswordVisibilityEvent,
): PasswordVisibility {
  return event.type === "toggle" ? event.checked : state;
}
