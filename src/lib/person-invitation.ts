import { emailInvitationState, memberLinkState } from "./invitations";
import type { PersonInvitationData } from "./person-private";
import { ARGENTINA_ZONE } from "./schedule-list";

const formatter = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "numeric",
  timeZone: ARGENTINA_ZONE,
});
/** «20/12» or «5/1», on the day it was in Argentina. */
const day = (iso: string) => formatter.format(new Date(iso));

export type PersonInvitationLine = {
  text: string;
  /** There is something to say besides «Todavía sin cuenta». */
  invited: boolean;
  /** The invitation this viewer may renew or cancel. */
  manage: string | null;
};
const NONE: PersonInvitationLine = {
  text: "Todavía sin cuenta",
  invited: false,
  manage: null,
};

/**
 * Where the person's way in stands, in one line; `null` once they have an
 * account. The states are the ones of the «Invitaciones» tab.
 */
export function personInvitationLine(
  { account, request, link }: PersonInvitationData,
  {
    now = new Date(),
    linkListed = false,
  }: {
    now?: Date;
    /** The open links are already listed on the screen. */
    linkListed?: boolean;
  } = {},
): PersonInvitationLine | null {
  if (account) return null;
  const say = (text: string, manage: string | null = null) => ({
    text,
    invited: true,
    manage,
  });
  if (request?.status === "sending")
    return say("Envío de la invitación en curso");
  if (request?.status === "needs_review")
    return say("La invitación requiere revisión");
  const email =
    request &&
    emailInvitationState(
      { status: request.status, expires_at: request.expiresAt },
      now,
    );
  if (request && email === "pending")
    return say(
      [
        request.sentAt
          ? `Invitación enviada el ${day(request.sentAt)}`
          : "Invitación enviada",
        ...(request.expiresAt ? [`vence el ${day(request.expiresAt)}`] : []),
      ].join(" · "),
      request.manage,
    );
  const shared = linkListed ? null : link;
  const linkState =
    shared &&
    memberLinkState(
      {
        redeemed_at: null,
        cancelled_at: null,
        expires_at: shared.expiresAt,
      },
      now,
    );
  if (shared && linkState === "pending")
    return say(
      `Enlace creado el ${day(shared.createdAt)} · vence el ${day(shared.expiresAt)}`,
    );
  if (request?.expiresAt && email === "expired")
    return say(
      `Invitación vencida el ${day(request.expiresAt)}`,
      request.manage,
    );
  if (shared) return say(`Enlace vencido el ${day(shared.expiresAt)}`);
  return NONE;
}
