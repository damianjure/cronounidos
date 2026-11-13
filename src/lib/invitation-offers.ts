import { z } from "zod";

// V2 E16: a team in an invitation is an OFFER the invited person accepts or
// rejects, team by team, with no reason (acta L662/L663). The rules live in the
// database (`respond_invitation_offer`); this is only the shape and the words.
export const offerList = z.array(
  z.object({
    id: z.uuid(),
    team_id: z.uuid(),
    team: z.string(),
    level: z.enum(["responsible", "collaborator"]),
    expires_at: z.string(),
    invited_by: z.string().nullable(),
  }),
);
export type InvitationOffer = z.infer<typeof offerList>[number];

export const levelLabel = (level: "responsible" | "collaborator") =>
  level === "responsible" ? "Responsable" : "Integrante";

const messages: Record<string, string> = {
  expired: "Esa invitación venció. Pedí una nueva a quien te invitó.",
  cancelled: "Esa invitación se canceló. Pedí una nueva a quien te invitó.",
  accepted: "Ya habías respondido esa invitación.",
  rejected: "Ya habías respondido esa invitación.",
  unverified:
    "Para aceptar tenés que ingresar con un correo verificado: confirmá el correo que te enviamos o entrá con Google.",
  email_mismatch:
    "Esta invitación es para otro correo. Ingresá con el correo al que llegó.",
  inviter_revoked:
    "Quien te invitó ya no puede dar este acceso. Pedí una invitación nueva.",
  identity_conflict:
    "Tu cuenta ya está vinculada a otra persona. Hablá con un administrador.",
  no_membership: "Tu cuenta no está activa. Hablá con un administrador.",
};
export function offerAnswerMessage(reason: string | undefined) {
  return (
    (reason && messages[reason]) ||
    "No pudimos registrar tu respuesta. Probá de nuevo."
  );
}

/**
 * The line Inicio shows after answering an offer (`?oferta=…`): what was done,
 * or why it could not be. Nothing when the page was not reached by answering.
 */
export function offerResultMessage(code: string | undefined) {
  if (!code) return null;
  if (code === "aceptada") return "Aceptaste la invitación.";
  if (code === "rechazada") return "Rechazaste la invitación.";
  return offerAnswerMessage(code);
}
