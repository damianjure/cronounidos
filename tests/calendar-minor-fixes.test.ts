import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(interno)/calendario/actions", () => ({
  regenerateCalendarLink: vi.fn(),
  revokeCalendarLink: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: vi.fn() }));
vi.mock("@/lib/rehearsal-meeting", () => ({
  loadMyResponsibleTeams: vi.fn(),
}));
import {
  CalendarLegend,
  MeetingLink,
  calendarTypeKey,
} from "@/components/calendar/calendar-month";
import { replacesLink } from "@/components/calendar/calendar-subscription";
import { loadMineIds } from "@/lib/cronograma-header";

const meeting = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Reunión de Sonido",
  date: "2026-12-10",
  draft: false,
  hasDraftChanges: false,
  typeName: null,
  typeColor: "#64748b",
  total: 4,
  confirmed: 2,
  pending: 2,
  unavailable: 0,
  vacant: 0,
  criticalMissing: false,
  teamName: "Sonido",
};
const link = (over: object = {}, showCoverage = true) =>
  renderToStaticMarkup(
    h(MeetingLink, { meeting: { ...meeting, ...over }, showCoverage }),
  );

describe("calendar day entry", () => {
  it("shows the stored title and the team, never «Sin tipo»", () => {
    const html = link();
    expect(html).toContain("Reunión de Sonido");
    expect(html).not.toContain("Reunión de equipo ·");
    expect(html).not.toContain("Sin tipo");
    expect(html).toContain("<small>Sonido · 50%");
    expect(link({ teamName: null })).not.toContain("Sin tipo");
  });
  it("names the dot of a team meeting", () => {
    expect(calendarTypeKey([meeting])).toEqual([
      { name: "De equipo", color: "#64748b" },
    ]);
  });
  it("leaves coverage out for whoever has no Puestos tab", () => {
    const html = link({ draft: true }, false);
    expect(html).not.toMatch(/50%|confirmados|puestos|data-coverage/i);
    expect(html).toContain("<small>Sonido · Borrador</small>");
  });
});

it("tells a team Responsable the figures are their team's", () => {
  const none = renderToStaticMarkup(
    h(MeetingLink, { meeting: { ...meeting, total: 0 }, ownTeam: true }),
  );
  expect(none).toContain("Sin puestos de tu equipo");
  expect(renderToStaticMarkup(h(CalendarLegend, { ownTeam: true }))).toContain(
    "puestos requeridos de tu equipo",
  );
  expect(renderToStaticMarkup(h(CalendarLegend))).not.toContain("tu equipo");
});

it("asks before replacing a phone link, not before the first one", () => {
  const status = { version: 1, createdAt: "2026-12-04T00:00:00Z" };
  expect(replacesLink(null, undefined)).toBe(false);
  expect(replacesLink(status, undefined)).toBe(true);
  expect(replacesLink(null, "https://example.test/feed")).toBe(true);
});

describe("«Mis reuniones»", () => {
  const OWN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const rehearsals = [
    { id: "22222222-2222-4222-8222-222222222222", owner_team_id: OWN },
    { id: "33333333-3333-4333-8333-333333333333", owner_team_id: OTHER },
  ];
  const client = (admin: boolean) => ({
    rpc: async (name: string) => ({
      data: name === "has_permission" ? admin : [],
      error: null,
    }),
    from: (table: string) => {
      let teams: string[] | undefined;
      const chain: Record<string, unknown> = {};
      for (const method of [
        "select",
        "eq",
        "is",
        "not",
        "gte",
        "order",
        "limit",
      ])
        chain[method] = () => chain;
      chain.in = (column: string, values: string[]) => {
        if (column === "owner_team_id") teams = values;
        return chain;
      };
      chain.maybeSingle = async () => ({
        data: { person_id: "p1" },
        error: null,
      });
      chain.then = (done: (value: unknown) => unknown) =>
        done({
          data:
            table === "team_memberships"
              ? [{ team_id: OWN }]
              : table === "area_roles"
                ? []
                : rehearsals.filter(
                    (r) => !teams || teams.includes(r.owner_team_id),
                  ),
          error: null,
        });
      return chain;
    },
  });
  const mine = (admin: boolean) =>
    loadMineIds(client(admin) as never, "org", "2026-12-04", "user");

  it("gives Admin only the team meetings of their own teams", async () => {
    expect(await mine(true)).toEqual([rehearsals[0].id]);
  });
  it("keeps everything readable for everyone else", async () => {
    expect(await mine(false)).toEqual(rehearsals.map((r) => r.id));
  });
});
