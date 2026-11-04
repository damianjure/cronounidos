// Email links (sign-up confirmation, invitation, password recovery) are single
// use. Some mail scanners and previewers open every link before the person
// does, which would spend it. So opening the link only shows a button; the link
// is used when the person presses it (a POST, which scanners do not send).
export const CONFIRM_TYPES = ["signup", "invite", "recovery", "email"] as const;
export type ConfirmType = (typeof CONFIRM_TYPES)[number];

// Only the shape is checked here; whether the token is valid is Supabase's call.
const TOKEN = /^[A-Za-z0-9_.~-]{8,256}$/;

export function parseConfirmLink(
  tokenHash: string | null | undefined,
  type: string | null | undefined,
): { tokenHash: string; type: ConfirmType } | null {
  if (!tokenHash || !type || !TOKEN.test(tokenHash)) return null;
  return (CONFIRM_TYPES as readonly string[]).includes(type)
    ? { tokenHash, type: type as ConfirmType }
    : null;
}

export const CONFIRM_COPY: Record<
  ConfirmType,
  { title: string; text: string; button: string; next: string }
> = {
  signup: {
    title: "Confirmá tu correo",
    text: "Tocá el botón para terminar de crear tu cuenta.",
    button: "Confirmar mi correo",
    next: "/inicio",
  },
  email: {
    title: "Confirmá tu correo",
    text: "Tocá el botón para confirmar tu correo.",
    button: "Confirmar mi correo",
    next: "/inicio",
  },
  invite: {
    title: "Aceptá tu invitación",
    text: "Tocá el botón para aceptar la invitación y elegir tu contraseña.",
    button: "Aceptar invitación",
    next: "/actualizar-clave",
  },
  recovery: {
    title: "Elegí tu nueva contraseña",
    text: "Tocá el botón para elegir una contraseña nueva.",
    button: "Continuar",
    next: "/actualizar-clave",
  },
};
