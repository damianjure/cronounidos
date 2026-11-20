import { expect, it } from "vitest";
import {
  emailInvitationState,
  isLinkToken,
  linkJoinMessage,
  memberLinkState,
  memberLinkUrl,
  stateLabel,
} from "@/lib/invitations";

const now = new Date("2026-11-20T12:00:00Z");
const past = "2026-11-19T12:00:00Z";
const future = "2026-12-01T12:00:00Z";

it("an email invitation is pending, accepted, expired or cancelled, never «sent»", () => {
  expect(
    emailInvitationState({ status: "pending", expires_at: future }, now),
  ).toBe("pending");
  expect(
    emailInvitationState({ status: "pending", expires_at: past }, now),
  ).toBe("expired");
  expect(
    emailInvitationState({ status: "approved", expires_at: past }, now),
  ).toBe("accepted");
  expect(
    emailInvitationState({ status: "cancelled", expires_at: future }, now),
  ).toBe("cancelled");
  for (const status of ["draft", "sending", "needs_review"])
    expect(emailInvitationState({ status, expires_at: null }, now)).toBe(
      "draft",
    );
  expect(Object.values(stateLabel).join(" ")).not.toMatch(
    /enviad|entregad|lleg/i,
  );
});

it("a link is accepted, cancelled, expired or pending, in that order of precedence", () => {
  const base = { redeemed_at: null, cancelled_at: null, expires_at: future };
  expect(memberLinkState(base, now)).toBe("pending");
  expect(memberLinkState({ ...base, expires_at: past }, now)).toBe("expired");
  expect(memberLinkState({ ...base, cancelled_at: past }, now)).toBe(
    "cancelled",
  );
  expect(
    memberLinkState(
      { ...base, redeemed_at: past, cancelled_at: past, expires_at: past },
      now,
    ),
  ).toBe("accepted");
});

it("only a 64-hex token is a link token", () => {
  expect(isLinkToken("a".repeat(64))).toBe(true);
  for (const bad of [
    "",
    "a".repeat(63),
    "A".repeat(64),
    "g".repeat(64),
    undefined,
    null,
    5,
  ])
    expect(isLinkToken(bad)).toBe(false);
});

it("the link points at the application and keeps the token out of the path", () => {
  const token = "b".repeat(64);
  expect(memberLinkUrl("https://app.example.invalid/crono", token)).toBe(
    `https://app.example.invalid/crono/unirse?t=${token}`,
  );
});

it("every reason a link can fail has a message that tells the person what to do", () => {
  for (const reason of [
    "unverified",
    "used",
    "expired",
    "cancelled",
    "invalid",
    "inviter_revoked",
    "suspended",
    "identity_conflict",
    "already_member",
    "offer_pending",
  ])
    expect(linkJoinMessage(reason).length).toBeGreaterThan(10);
  // F1-18: el aviso decidido el 19/11/2026.
  expect(linkJoinMessage("offer_pending")).toMatch(
    /^Ya hay una oferta pendiente para esta persona/,
  );
  expect(linkJoinMessage("algo-raro")).toMatch(/no pudimos/i);
});

// F1-18: una oferta rechazada no puede mostrarse como «Aceptada».
it("una invitación aprobada cuyas ofertas se rechazaron figura «Rechazada», no «Aceptada»", () => {
  const approved = { status: "approved", expires_at: past };
  expect(stateLabel.rejected).toBe("Rechazada");
  expect(emailInvitationState(approved, now, ["rejected"])).toBe("rejected");
  expect(emailInvitationState(approved, now, ["rejected", "cancelled"])).toBe(
    "rejected",
  );
  // Basta una aceptada, o ninguna oferta (acceso directo): sigue «Aceptada».
  expect(emailInvitationState(approved, now, ["rejected", "accepted"])).toBe(
    "accepted",
  );
  expect(emailInvitationState(approved, now, [])).toBe("accepted");
  expect(emailInvitationState(approved, now)).toBe("accepted");
  // Las demás no cambian.
  expect(
    emailInvitationState({ status: "pending", expires_at: future }, now, [
      "rejected",
    ]),
  ).toBe("pending");
});

it("un enlace canjeado cuya oferta se rechazó figura «Rechazada»", () => {
  const redeemed = {
    redeemed_at: past,
    cancelled_at: null,
    expires_at: future,
  };
  expect(memberLinkState(redeemed, now, ["rejected"])).toBe("rejected");
  expect(memberLinkState(redeemed, now, ["accepted"])).toBe("accepted");
  expect(memberLinkState(redeemed, now, ["pending"])).toBe("accepted");
  expect(memberLinkState(redeemed, now)).toBe("accepted");
});
