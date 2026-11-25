import { describe, expect, it } from "vitest";
import { LEVEL_LABEL, showWelcome, welcome } from "@/lib/welcome";

const base = { seen: false, special: null, areas: [], next: null };
describe("first entry summary", () => {
  it("parses the server summary and labels the levels in Spanish", () => {
    const w = welcome.parse({
      ...base,
      areas: [{ team: "Música", level: "collaborator" }],
    });
    expect(LEVEL_LABEL[w.areas[0].level]).toBe("Integrante");
  });
  it("shows only when unseen and there is something to say", () => {
    expect(showWelcome(null)).toBe(false);
    expect(showWelcome(base)).toBe(false);
    // The next assignment alone does not warrant the card: it lives in Inicio's next step.
    expect(
      showWelcome({
        ...base,
        next: {
          meetingId: "11111111-1111-4111-8111-111111111111",
          title: "Domingo",
          date: "2029-10-07",
          detail: "",
        },
      }),
    ).toBe(false);
    expect(showWelcome({ ...base, special: "admin" })).toBe(true);
    expect(welcome.safeParse({ ...base, special: "production" }).success).toBe(
      false,
    );
    expect(showWelcome({ ...base, seen: true, special: "admin" })).toBe(false);
  });
  it("rejects an unknown level", () => {
    expect(
      welcome.safeParse({ ...base, areas: [{ team: "X", level: "boss" }] })
        .success,
    ).toBe(false);
  });
});
