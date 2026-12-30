import { describe, expect, it } from "vitest";
import { menuRoles, navigationFor } from "@/lib/nav";
import { showWelcome, welcome, welcomeLine } from "@/lib/welcome";
import { welcomeSteps } from "@/lib/welcome-tour";

const base = { seen: false, special: null, areas: [], next: null };
describe("first entry summary", () => {
  it("says who the account is, with every team", () => {
    const line = (summary: object) =>
      welcomeLine(welcome.parse({ ...base, ...summary }));
    const musica = { team: "Música", level: "responsible" };
    const sonido = { team: "Sonido", level: "collaborator" };
    const video = { team: "Video", level: "collaborator" };
    expect(line({ special: "consulta" })).toBe("Entrás como Pastor.");
    expect(line({ areas: [sonido, video] })).toBe(
      "Entrás como Integrante de Sonido y Video.",
    );
    expect(line({ areas: [sonido, musica] })).toBe(
      "Entrás como Responsable de Música e Integrante de Sonido.",
    );
    expect(line({ special: "admin", areas: [musica] })).toBe(
      "Entrás como Admin y Responsable de Música.",
    );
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

describe("welcome tour", () => {
  const nobody = { admin: false, special: null, programLevel: null, areas: [] };
  const area = (level: "responsible" | "collaborator") => [
    { teamId: "a", name: "Sonido", level },
  ];
  const program = (level: "responsible" | "collaborator") => ({
    ...nobody,
    programLevel: level,
    programTeamId: "p",
    areas: [{ teamId: "p", name: "Programa", level }],
  });
  const accounts = [
    { ...nobody, admin: true },
    { ...nobody, special: "consulta" as const },
    { ...nobody, areas: area("responsible") },
    { ...nobody, areas: area("collaborator") },
    program("responsible"),
    program("collaborator"),
  ];
  const path = (selector: string) => /href\$="([^"]+)"/.exec(selector)![1];

  it("each role gets steps that point only at its own menu", () => {
    for (const context of accounts) {
      const role = menuRoles(context)[0];
      const steps = welcomeSteps[role]!;
      const { primary, all } = navigationFor(context);
      const bar = [...primary.map((entry) => entry.href), "/mas"];
      const side = all.map((entry) => entry.href);
      const lit = (place: string) =>
        steps.flatMap((step) =>
          step.target.filter((t) => t.startsWith(place)).map(path),
        );
      expect(bar, role).toEqual(expect.arrayContaining(lit(".bottom-nav")));
      expect(side, role).toEqual(expect.arrayContaining(lit(".sidebar")));
      expect(lit(".bottom-nav"), role).toHaveLength(3);
    }
  });

  it("without a team there is no welcome", () => {
    expect(welcomeSteps[menuRoles(nobody)[0]]).toBeUndefined();
    expect(welcomeSteps[menuRoles(null)[0]]).toBeUndefined();
  });

  it("the words of every step stay short", () => {
    for (const step of Object.values(welcomeSteps).flat()) {
      expect(step.title.length, step.title).toBeLessThanOrEqual(30);
      expect(step.text.length, step.text).toBeLessThanOrEqual(70);
    }
  });
});
