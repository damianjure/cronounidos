// Invitation states and the one-use member link, shared by the screens.
import type { FormResult } from "./ux-forms";

/** `existingAccount`: no email left, the access was added to that account. */
export type InvitationResult = FormResult & { existingAccount?: boolean };

export type InvitationState =
  "pending" | "accepted" | "rejected" | "expired" | "cancelled" | "draft";

export const stateLabel: Record<InvitationState, string> = {
  pending: "Pendiente",
  accepted: "Aceptada",
  rejected: "Rechazada",
  expired: "Vencida",
  cancelled: "Cancelada",
  draft: "Sin invitar todavía",
};

/** What the state does NOT say: the app cannot know whether the email arrived. */
export const DELIVERY_NOTE =
  "El estado no confirma que el correo haya llegado a la persona.";

/**
 * F1-18: the request or the link is «approved»/«redeemed» as soon as the person
 * signs in, but each team is an offer they may reject. When they answered and
 * accepted none, it reads «Rechazada», never «Aceptada».
 */
/** Groups offer statuses by the invitation (request or link) they belong to. */
export function offerStatusesById(
  rows: readonly { id: string | null; status: string | null }[],
) {
  const byId = new Map<string, string[]>();
  for (const { id, status } of rows)
    if (id && status) byId.set(id, [...(byId.get(id) ?? []), status]);
  return byId;
}

function answered(offers: readonly string[] | undefined): InvitationState {
  return offers?.includes("rejected") && !offers.includes("accepted")
    ? "rejected"
    : "accepted";
}

export function emailInvitationState(
  row: { status: string; expires_at: string | null },
  now = new Date(),
  offers?: readonly string[],
): InvitationState {
  if (row.status === "approved") return answered(offers);
  if (row.status === "cancelled") return "cancelled";
  if (row.status === "pending")
    return row.expires_at && new Date(row.expires_at) < now
      ? "expired"
      : "pending";
  return "draft";
}

export function memberLinkState(
  row: {
    redeemed_at: string | null;
    cancelled_at: string | null;
    expires_at: string;
  },
  now = new Date(),
  offers?: readonly string[],
): InvitationState {
  if (row.redeemed_at) return answered(offers);
  if (row.cancelled_at) return "cancelled";
  return new Date(row.expires_at) < now ? "expired" : "pending";
}

export const LINK_COOKIE = "unirse";
export const LINK_CONSENT_COOKIE = "unirse-confirmado";
export const isLinkToken = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{64}$/.test(v);

export function memberLinkUrl(base: string, token: string) {
  return `${base}/unirse?t=${token}`;
}

const joinMessages: Record<string, string> = {
  unverified:
    "Para unirte tenés que ingresar con un correo verificado: entrá con Google o confirmá el correo que te enviamos.",
  used: "Este enlace ya se usó. Pedí uno nuevo a quien te invitó.",
  expired: "Este enlace venció. Pedí uno nuevo a quien te invitó.",
  cancelled: "Este enlace fue cancelado. Pedí uno nuevo a quien te invitó.",
  invalid: "Este enlace no es válido. Revisá que esté completo.",
  inviter_revoked:
    "Quien te invitó ya no puede invitar a este equipo. Pedí un enlace nuevo.",
  suspended: "Tu cuenta está suspendida. Hablá con Admin.",
  rejected: "No aprobaron tu cuenta. Hablá con Admin.",
  account_deleted: "Tu cuenta fue eliminada. Hablá con Admin.",
  identity_conflict:
    "Tu cuenta ya está vinculada a otra persona de otra organización. Hablá con Admin.",
  needs_name:
    "Antes de unirte, completá tu nombre en «Tus datos». El enlace no se usó.",
  already_member: "Ya sos parte de este equipo. El enlace no se usó.",
  // F1-18: la persona ya tiene una oferta pendiente de ese equipo.
  offer_pending:
    "Ya hay una oferta pendiente para esta persona: respondela en Inicio. El enlace no se usó.",
  // DECISIONS 24/12/2026 · enlace para una persona puntual.
  person_taken:
    "Esa ficha ya tiene una cuenta. Si es tuya, ingresá con ella; si no, avisá a quien te invitó.",
  person_inactive: "Esa ficha está desactivada. Avisá a quien te invitó.",
  account_linked:
    "Tu cuenta ya está vinculada a una ficha. El enlace no se usó.",
  email_other_person:
    "Tu correo ya figura en otra ficha. El enlace no se usó: avisá a quien te invitó.",
  person_invited:
    "Esa ficha tiene una invitación por correo pendiente. El enlace no se usó: entrá con esa invitación o pedí que la cancelen.",
  person_scope:
    "Esa ficha ahora está en más de un equipo. El enlace no se usó: pedí uno nuevo a Admin.",
};
export function linkJoinMessage(reason: string | undefined) {
  return (
    (reason && joinMessages[reason]) ||
    "No pudimos unirte con este enlace. Reintentá o pedí uno nuevo."
  );
}

/** The reference or nickname of a link: trimmed, none when blank, at most 80. */
export const REFERENCE_MAX = 80;
export function referenceFromForm(form: FormData): string | null {
  const v = form.get("reference");
  const ref = typeof v === "string" ? v.trim().slice(0, REFERENCE_MAX) : "";
  return ref === "" ? null : ref;
}
