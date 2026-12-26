// Visual improvements E4, option 6 (rest): inside a meeting the bottom menu
// marks the section you came from, the same one «‹» goes back to; if that
// section is not in the bar, «Más».
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bottomCurrent, navigationFor, type NavContext } from "@/lib/nav";

const ctx = (over: Partial<NavContext> = {}): NavContext => ({
  admin: false,
  special: null,
  programLevel: null,
  areas: [],
  ...over,
});
const M = "6d6ee42c-5c5b-4b73-8162-2a61d94bbbf2";
const admin = navigationFor(ctx({ admin: true }));
const member = navigationFor(
  ctx({ areas: [{ teamId: "t1", name: "Música", level: "collaborator" }] }),
);

describe("E4 · the bottom menu inside a meeting", () => {
  it("opened from Inicio, Inicio stays marked", () => {
    expect(bottomCurrent(member, `/cronograma/${M}/ver`, "inicio")).toBe(
      "/inicio",
    );
    expect(bottomCurrent(admin, `/cronograma/${M}/personas`, "inicio")).toBe(
      "/inicio",
    );
  });
  it("with no origin it is the Cronograma, in the bar of admin and member alike", () => {
    expect(bottomCurrent(admin, `/cronograma/${M}`)).toBe("/cronograma");
    // The member's bar has «Reuniones» now (it used to be «Notas»).
    expect(bottomCurrent(member, `/cronograma/${M}/ver`)).toBe("/cronograma");
  });
  it("an origin owned by an entry of the bar marks it; one that lives in «Más» marks «Más»", () => {
    // Calendario is a view of «Reuniones»; the notices list is the Bandeja.
    expect(bottomCurrent(member, `/cronograma/${M}/ver`, "calendario")).toBe(
      "/cronograma",
    );
    expect(bottomCurrent(member, `/repertorio/${M}`, "notificaciones")).toBe(
      "/bandeja",
    );
    expect(bottomCurrent(member, `/repertorio/${M}`, "canciones")).toBe("/mas");
  });
  it("outside a meeting nothing changes", () => {
    expect(bottomCurrent(member, "/inicio", "calendario")).toBe("/inicio");
    expect(bottomCurrent(admin, "/cronograma/nueva")).toBe("/cronograma");
    // Calendario is a view of «Reuniones» (DECISIONS 10/12/2026), which owns it.
    expect(bottomCurrent(member, "/calendario")).toBe("/cronograma");
    expect(member.primary.map((entry) => entry.href)).not.toContain(
      "/calendario",
    );
  });
  it("«Más» is marked on its own page and on every section that is not in the bar", () => {
    expect(bottomCurrent(member, "/mas")).toBe("/mas");
    expect(bottomCurrent(member, "/cuenta")).toBe("/mas");
    const bar = member.primary.map((entry) => entry.href);
    const behindMore = member.all.filter((entry) => !bar.includes(entry.href));
    expect(behindMore.length).toBeGreaterThan(0);
    for (const entry of behindMore)
      expect(bottomCurrent(member, entry.href), entry.href).toBe("/mas");
    for (const href of bar) expect(bottomCurrent(member, href)).toBe(href);
  });
  it("a page that belongs to no section marks nothing", () => {
    expect(bottomCurrent(member, "/no-existe")).toBeUndefined();
  });
  it("the bar uses it and reads «?volver=» without a Suspense boundary", () => {
    const shell = readFileSync("src/components/shell.tsx", "utf8");
    expect(shell).toContain("bottomCurrent(");
    expect(shell).not.toContain("useSearchParams");
  });
});
