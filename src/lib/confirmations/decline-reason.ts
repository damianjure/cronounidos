// The reason is optional (owner decision 16/11/2026); only the maximum applies.
export const DECLINE_REASON_MAX = 300;
export const DECLINE_REASON_TOO_LONG =
  "El motivo puede tener hasta 300 caracteres.";
export function declineReasonMessage(value: string) {
  return value.trim().length > DECLINE_REASON_MAX
    ? DECLINE_REASON_TOO_LONG
    : null;
}
