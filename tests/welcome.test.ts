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
    expect(showWelcome({ ...base, special: "production" })).toBe(true);
    expect(showWelcome({ ...base, seen: true, special: "admin" })).toBe(false);
  });
  it("rejects an unknown level", () => {
    expect(
      welcome.safeParse({ ...base, areas: [{ team: "X", level: "boss" }] })
        .success,
    ).toBe(false);
  });
});
