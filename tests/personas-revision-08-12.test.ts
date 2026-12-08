// Personas review 08/12/2026 (owner, «Dale, arreglalos»): one list of teams
// whose folded row is the coverage card, the closed-meeting notice on top,
// «Cómo funciona» at the end, «Crítico»/«Requerido» as 24 px labels, folded
// titles at 700 that let their pill drop below, and the referent picked with
// the standard picker instead of a 30-name dropdown.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(
  "src/app/(interno)/cronograma/[id]/personas/page.tsx",
  "utf8",
);
const summary = readFileSync(
  "src/components/meeting/personas-summary.tsx",
  "utf8",
);
const participants = readFileSync(
  "src/components/meeting/personas-participants.tsx",
  "utf8",
);
const css = readFileSync("src/app/globals.css", "utf8");
const at = (text: string) => {
  const i = page.indexOf(text);
  expect(i, text).toBeGreaterThan(-1);
  return i;
};

describe("Personas: one list of teams", () => {
  it("no longer draws «Estado por equipo» apart from the posts", () => {
    expect(summary).not.toContain("Estado por equipo");
    expect(page).not.toContain("Puestos por equipo");
  });

  it("folds each team under its coverage head", () => {
    expect(page).toContain("head={");
    expect(page).toContain("<TeamCoverageHead");
    expect(summary).toMatch(
      /<h2 className="team-tone-pill" data-team=\{tone\}>/,
    );
  });

  it("puts the closed notice above the summary and «Cómo funciona» last", () => {
    expect(at("Reunión cerrada · solo lectura.")).toBeLessThan(
      at("<PersonasSummary"),
    );
    expect(at("<summary>Cómo funciona</summary>")).toBeGreaterThan(
      at("<PositionsLeaders"),
    );
  });

  it("colors each team by the order of the church's teams", () => {
    expect(page).toContain('.from("teams")');
    expect(page).toContain("teamTones(");
  });
});

describe("Personas: labels and titles", () => {
  it("draws «Crítico» and «Requerido» without a border, 24 px high", () => {
    expect(css).toMatch(
      /\.position-head \.pill\[data-priority\] \{ border: 0;[^}]*line-height: 16px; padding-block: var\(--space-1\); \}/,
    );
  });

  it("titles folded rows at 700 and lets the state pill wrap below", () => {
    expect(css).toContain(
      ".vista-personas-reunion .team-accordion > summary { flex-wrap: wrap; }",
    );
    expect(css).toMatch(
      /\.vista-personas-reunion \.team-accordion > summary h2 \{ font-weight: var\(--weight-bold\);/,
    );
  });

  it("paints the team pill with its tone pair", () => {
    for (let i = 0; i < 6; i++)
      expect(css).toContain(
        `.team-tone-pill[data-team="${i}"] { background: var(--team-${i}-bg); color: var(--team-${i}); }`,
      );
  });
});

describe("Personas: referent of a new group", () => {
  it("uses the standard picker, not a dropdown of every person", () => {
    expect(participants).not.toContain('<select name="referentId"');
    expect(participants).toContain("<ReferentPicker");
  });
});
