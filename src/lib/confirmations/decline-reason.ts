// Mirrors the minimum checked by confirmationRequest on the server.
export function declineReasonMessage(value: string) {
  return value.trim().length < 3
    ? "Contanos por qué no podés (mínimo 3 caracteres)."
    : null;
}
