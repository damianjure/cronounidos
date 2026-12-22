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
    "Tu cuenta ya está vinculada a otra persona. Hablá con Admin.",
  no_membership: "Tu cuenta no está activa. Hablá con Admin.",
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

/** CONF-2: line Inicio shows after answering a rehearsal invitation (`?ensayo=…`). */
export function rehearsalResultMessage(code: string | undefined) {
  if (code === "aceptado")
    return { ok: true, text: "Aceptaste la invitación al ensayo." };
  if (code === "rechazado")
    return { ok: true, text: "Rechazaste la invitación al ensayo." };
  if (code === "fecha")
    return {
      ok: false,
      text: "El ensayo cambió de fecha mientras respondías. Mirá la fecha nueva y respondé de nuevo.",
    };
  if (code === "error")
    return {
      ok: false,
      text: "No se pudo registrar tu respuesta al ensayo. Probá de nuevo o abrí el ensayo.",
    };
  return null;
}

/**
 * R-12: the line Inicio shows after answering «Te propusieron como Responsable»
 * (`?responsable=…`). Accepting says what comes next: the faculties summary
 * (a notice) and where to review them.
 */
export function responsibleResultMessage(code: string | undefined) {
  if (code === "aceptada")
    return {
      ok: true,
      text: "Listo: ahora sos Responsable. Te dejamos un aviso con el resumen de las facultades de tus Integrantes para que lo revises.",
      links: [
        { href: "/bandeja?tab=leer", label: "Ver el resumen en la Bandeja" },
        {
          href: "/mi-area/equipo",
          label: "Revisar facultades en Equipo",
        },
      ],
    };
  if (code === "rechazada")
    return {
      ok: true,
      text: "Rechazaste la propuesta. El equipo sigue como estaba y se avisó a quien te propuso.",
      links: [],
    };
  if (code === "sin-efecto")
    return {
      ok: false,
      text: "Esa propuesta ya no vale: quien te propuso no puede nombrar Responsables. No cambió nada.",
      links: [],
    };
  if (code === "sin-confirmar")
    return {
      ok: false,
      text: "No pudimos confirmar el resultado. Revisá tu equipo antes de volver a intentar.",
      links: [{ href: "/mi-area/equipo", label: "Revisar en Equipo" }],
    };
  if (code === "limite")
    return {
      ok: false,
      text: "Ese equipo ya tiene 4 Responsables, el máximo. Avisale a Admin.",
      links: [],
    };
  if (code === "error")
    return {
      ok: false,
      text: "No pudimos registrar tu respuesta. Probá de nuevo.",
      links: [],
    };
  return null;
}
