import { createElement } from "react";
import { prerender } from "react-dom/static";
import { describe, expect, it } from "vitest";
import { TeamCoverageHead } from "@/components/meeting/personas-summary";
import { teamTone } from "@/lib/team-tone";
import { staffing } from "@/lib/staffing/model";
import { teamCoverage } from "@/lib/staffing/positions-summary";

// 22/12/2026: each team is one line: its name in its tone, what is missing in
// words and «n de m». The ring and the faces of E5 were retired.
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
const render = async (
  teams: ReturnType<typeof teamCoverage>,
  ready?: "ready" | "building",
) => {
  const { prelude } = await prerender(
    createElement(
      "div",
      null,
      teams.map((row) =>
        createElement(TeamCoverageHead, {
          key: row.id,
          team: row,
          tone: teamTone(row.id),
          ready: ready && {
            teamId: row.id,
            name: row.name,
            state: ready,
            confirmed: row.confirmed,
            required: row.total,
          },
        }),
      ),
    ),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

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
  it("counts who is confirmed and lists the open required places, leaving optional ones out", () => {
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
    expect(row.open).toEqual(["Bajo", "Teclado"]);
  });
});

describe("team row", () => {
  const row = (
    posts: ReturnType<typeof position>[],
    ready?: "ready" | "building",
  ) => render(teamCoverage(view(posts), meeting), ready);

  it("says the count and what is missing, in the team tone", async () => {
    const html = await row([
      position(1, "Guitarra", "required", "confirmed"),
      position(2, "Bajo", "required", "pending"),
    ]);
    expect(html).toContain(`data-team="${teamTone(team)}"`);
    expect(html).toContain("1 de 2");
    expect(html).toContain("Falta Bajo");
    expect(html).toContain('data-tone="pending"');
  });

  it("says «Sin confirmados» when nobody did", async () => {
    const html = await row([
      position(1, "Guitarra", "required", "pending"),
      position(2, "Bajo", "required", null),
    ]);
    expect(html).toContain("Sin confirmados");
    expect(html).toContain("0 de 2");
  });

  it("complete is not «ready» until the team is marked", async () => {
    const done = [position(1, "Guitarra", "required", "confirmed")];
    expect(await row(done, "building")).toContain("Falta marcar «Listo»");
    expect(await row(done, "ready")).toContain("Equipo listo");
    // The ready state could not be read: it claims nothing about it.
    const unknown = await row(done);
    expect(unknown).toContain("Todos confirmados");
    expect(unknown).toContain('data-tone="success"');
  });

  it("without required posts there is no count", async () => {
    const html = await row([position(1, "Luces", "optional", null)]);
    expect(html).toContain("Sin puestos requeridos");
    expect(html).not.toContain("0 de 0");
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
