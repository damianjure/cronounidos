import { describe, expect, it } from "vitest";
import { personInvitationLine } from "@/lib/person-invitation";
import type { PersonInvitationData } from "@/lib/person-private";

const now = new Date("2026-12-22T12:00:00Z");
const MANAGE = "00000000-0000-4000-8000-000000000009";
const request = (
  status: string,
  expiresAt: string | null = "2026-12-27T12:00:00Z",
) => ({
  status,
  sentAt: "2026-12-20T12:00:00Z",
  expiresAt,
  manage: MANAGE,
});
const link = (expiresAt = "2027-01-15T12:00:00Z") => ({
  createdAt: "2026-12-16T12:00:00Z",
  expiresAt,
});
const line = (data: Partial<PersonInvitationData>, linkListed = false) =>
  personInvitationLine(
    { account: false, request: null, link: null, ...data },
    { now, linkListed },
  );
const NONE = { text: "Todavía sin cuenta", invited: false, manage: null };

describe("the invitation of a person, in one line", () => {
  it("sent, with when it left and until when it works", () => {
    expect(line({ request: request("pending") })).toEqual({
      text: "Invitación enviada el 20/12 · vence el 27/12",
      invited: true,
      manage: MANAGE,
    });
  });
  it("expired, and it can still be renewed", () => {
    expect(
      line({ request: request("pending", "2026-12-21T12:00:00Z") }),
    ).toEqual({
      text: "Invitación vencida el 21/12",
      invited: true,
      manage: MANAGE,
    });
  });
  it("the day is the one in Argentina, not in UTC", () => {
    expect(
      line({
        request: {
          ...request("pending", "2026-12-28T01:30:00Z"),
          sentAt: "2026-12-21T02:00:00Z",
        },
      })?.text,
    ).toBe("Invitación enviada el 20/12 · vence el 27/12");
  });
  it("never sent, cancelled or used by an account that is gone: no account yet", () => {
    for (const status of ["draft", "cancelled", "approved"])
      expect(line({ request: request(status) }), status).toEqual(NONE);
    expect(line({})).toEqual(NONE);
  });
  it("an email nobody can confirm is not said to be sent", () => {
    for (const status of ["sending", "needs_review"]) {
      const said = line({ request: request(status) });
      expect(said?.text, status).not.toContain("enviada");
      expect(said?.invited, status).toBe(true);
      expect(said?.manage, status).toBeNull();
    }
  });
  it("a link counts too, over an expired email and only if it is not listed", () => {
    const open = "Enlace creado el 16/12 · vence el 15/1";
    expect(line({ link: link() })?.text).toBe(open);
    expect(
      line({
        request: request("pending", "2026-12-21T12:00:00Z"),
        link: link(),
      })?.text,
    ).toBe(open);
    expect(line({ link: link("2026-12-21T12:00:00Z") })?.text).toBe(
      "Enlace vencido el 21/12",
    );
    expect(line({ link: link() }, true)).toEqual(NONE);
  });
  it("with an account there is nothing to say", () => {
    expect(line({ account: true, request: request("pending") })).toBeNull();
  });
});
