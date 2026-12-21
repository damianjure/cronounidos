import { readFileSync } from "node:fs";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { describe, expect, it } from "vitest";
import { TeamCoverageHead } from "@/components/meeting/personas-summary";
import { teamTone } from "@/lib/team-tone";
import { staffing } from "@/lib/staffing/model";
import { teamCoverage } from "@/lib/staffing/positions-summary";

// E5 · option 7: each team shows a ring «n/m», the faces of who is confirmed
// and one dashed hole per place still open, with what is missing in words.
const meeting = "10000000-0000-4000-8000-000000000001";
const team = "20000000-0000-4000-8000-000000000001";
const n = (i: number) =>
  `30000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const position = (
  i: number,
  role: string,
  priority: "critical" | "required" | "optional",
  status: "pending" | "confirmed" | "unavailable" | "unsure" | null,
  person = i,
) => ({
  id: n(i),
  role,
  priority,
  index: 1,
  assignment: status
    ? {
        id: n(i + 100),
        personId: n(person + 200),
        personName: `Persona ${person}`,
        status,
        respondedAt: null,
      }
    : null,
  history: [],
});
const view = (positions: ReturnType<typeof position>[]) =>
  staffing.parse({
    meetingId: meeting,
    title: "Culto ficticio",
    version: 1,
    closed: false,
    teams: [
      {
        id: team,
        name: "Música",
        configure: false,
        roles: [],
        people: [],
        positions,
      },
    ],
  });

// 08/12/2026: the coverage row is now the folded head of each team.
const render = async (teams: ReturnType<typeof teamCoverage>) => {
  const { prelude } = await prerender(
    createElement(
      "div",
      null,
      teams.map((row) =>
        createElement(TeamCoverageHead, {
          key: row.id,
          team: row,
          tone: teamTone(row.id),
        }),
      ),
    ),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("team tone", () => {
  it("gives every team one of six tones, always the same for the same id", () => {
    const ids = Array.from({ length: 40 }, (_, i) => n(i));
    for (const id of ids) {
      expect(teamTone(id)).toBeGreaterThanOrEqual(0);
      expect(teamTone(id)).toBeLessThan(6);
      expect(teamTone(id)).toBe(teamTone(id));
    }
    expect(new Set(ids.map(teamTone)).size).toBeGreaterThan(3);
  });
});

describe("teamCoverage", () => {
  it("lists who is confirmed and the open required places, leaving optional ones out", () => {
    const [row] = teamCoverage(
      view([
        position(1, "Guitarra", "critical", "confirmed"),
        position(2, "Bajo", "required", "pending"),
        position(3, "Voz", "required", "confirmed", 1),
        position(4, "Teclado", "required", null),
        position(5, "Coros", "optional", null),
      ]),
      meeting,
    );
    expect(row).toMatchObject({ confirmed: 2, total: 4 });
    // The same person in two posts is one face.
    expect(row.faces).toEqual([{ id: n(201), name: "Persona 1" }]);
    expect(row.open).toEqual(["Bajo", "Teclado"]);
  });
});

describe("PersonasSummary · coverage rows", () => {
  it("draws the ring in the team tone with the count also in words", async () => {
    const html = await render(
      teamCoverage(
        view([
          position(1, "Guitarra", "required", "confirmed"),
          position(2, "Bajo", "required", "pending"),
        ]),
        meeting,
      ),
    );
    expect(html).toContain('class="coverage-ring"');
    expect(html).toContain(`data-team="${teamTone(team)}"`);
    expect(html).toContain("--ring:50%");
    expect(html).toMatch(/aria-hidden="true">1\/2</);
    expect(html).toContain("1 de 2 confirmados");
    expect(html).toContain("Falta Bajo");
  });

  it("shows one face per confirmed person and one hole per open place", async () => {
    const html = await render(
      teamCoverage(
        view([
          position(1, "Guitarra", "required", "confirmed"),
          position(2, "Bajo", "required", "pending"),
          position(3, "Teclado", "required", null),
        ]),
        meeting,
      ),
    );
    expect(count(html, "avatar avatar-sm")).toBe(1);
    expect(count(html, 'class="coverage-hole"')).toBe(2);
  });

  it("keeps four places at most and counts the rest", async () => {
    const html = await render(
      teamCoverage(
        view(
          Array.from({ length: 7 }, (_, i) =>
            position(
              i + 1,
              `Puesto ${i + 1}`,
              "required",
              i < 2 ? "confirmed" : null,
            ),
          ),
        ),
        meeting,
      ),
    );
    expect(count(html, "avatar avatar-sm")).toBe(2);
    expect(count(html, 'class="coverage-hole"')).toBe(2);
    expect(html).toContain("+3");
    expect(html).toContain('class="coverage-faces" aria-hidden="true"');
  });

  it("says the coverage words, and «Sin confirmados» when nobody did", async () => {
    const full = await render(
      teamCoverage(
        view([position(1, "Guitarra", "required", "confirmed")]),
        meeting,
      ),
    );
    expect(full).toContain("Todos confirmados");
    expect(full).not.toContain("coverage-hole");
    const none = await render(
      teamCoverage(
        view([position(1, "Guitarra", "required", "pending")]),
        meeting,
      ),
    );
    expect(none).toContain("Sin confirmados");
  });

  it("keeps the coverage words for a missing critical post and names it", async () => {
    const html = await render(
      teamCoverage(
        view([
          position(1, "Guitarra", "required", "confirmed"),
          position(3, "Voz 1", "required", "confirmed"),
          position(4, "Voz 2", "required", "confirmed"),
          position(5, "Bajo", "required", "confirmed"),
          position(2, "Sonido", "critical", null),
        ]),
        meeting,
      ),
    );
    expect(html).toContain("Falta confirmar un puesto crítico");
    expect(html).toContain("Falta Sonido");
  });
});

describe("coverage ring CSS", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  it("paints the ring with a conic gradient of the team tone, no raw colors", () => {
    const block = css.slice(css.indexOf(".coverage-ring {"));
    expect(block.slice(0, 600)).toMatch(/conic-gradient\(\s*var\(--ring-color/);
    for (let i = 0; i < 6; i++)
      expect(css).toContain(
        `.coverage-ring[data-team="${i}"] { --ring-color: var(--team-${i}); }`,
      );
    expect(css).toMatch(/\.coverage-hole \{[^}]*dashed/);
  });
});

describe("team section", () => {
  it("marks each team section of Personas with the same tone dot as its ring", () => {
    const source = readFileSync(
      "src/components/meeting/positions-team.tsx",
      "utf8",
    );
    expect(source).toMatch(
      /className="team-tone-dot"\s+data-team=\{teamTone\(team\.id\)\}/,
    );
    const css = readFileSync("src/app/globals.css", "utf8");
    for (let i = 0; i < 6; i++)
      expect(css).toContain(
        `.team-tone-dot[data-team="${i}"] { background: var(--team-${i}); }`,
      );
  });
});

describe("open places with a repeated role", () => {
  it("numbers the posts of a role that repeats in the team", () => {
    const v = view([
      { ...position(1, "Voz", "required", null), index: 1 },
      { ...position(2, "Voz", "required", null), index: 2 },
      position(3, "Teclado", "required", null),
    ]);
    expect(teamCoverage(v, meeting)[0].open).toEqual([
      "Voz 1",
      "Voz 2",
      "Teclado",
    ]);
  });
});
