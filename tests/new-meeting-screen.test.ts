import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  canEdit: vi.fn(),
  editor: vi.fn(),
  teams: vi.fn(),
  active: vi.fn(),
}));
vi.mock("@/app/(interno)/cronograma/nueva/preview-actions", () => ({
  creationPreview: vi.fn(),
  meetingsOnDay: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/editor/server", () => ({
  canEditMeetings: m.canEdit,
  editorContext: m.editor,
  loadCatalog: async () => ({ meetingTypes: [], series: [] }),
  EditorPermissionDeniedError: class extends Error {},
}));
vi.mock("@/lib/rehearsal-meeting", () => ({
  loadMyResponsibleTeams: m.teams,
  loadActiveTeams: m.active,
}));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  createMeeting: vi.fn(),
  baseAnswerSummary: vi.fn(),
  worshipDayOffer: vi.fn(),
}));
vi.mock("@/lib/rehearsal-actions", () => ({ createTeamRehearsal: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import NewMeeting from "@/app/(interno)/cronograma/nueva/page";
import {
  NewMeetingForm,
  NewRehearsalForm,
} from "@/components/editor/new-meeting-form";

const team = { id: "a", name: "Programa" };
const query = () => {
  const chain: Record<string, unknown> = {
    then: (done: (v: unknown) => unknown) => done({ data: [], error: null }),
  };
  for (const name of [
    "select",
    "eq",
    "neq",
    "is",
    "lte",
    "gt",
    "order",
    "limit",
  ])
    chain[name] = () => chain;
  return chain;
};
const page = async (params: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await NewMeeting({ searchParams: Promise.resolve(params) }),
  );
const rehearsal = (teams = [team, { id: "b", name: "Música" }]) =>
  renderToStaticMarkup(h(NewRehearsalForm, { teams: teams.slice(0, 1) }));
const beforeFold = (html: string) => html.split("<details")[0];

beforeEach(() => {
  vi.resetAllMocks();
  m.canEdit.mockResolvedValue(true);
  m.teams.mockResolvedValue([]);
  m.active.mockResolvedValue([]);
  m.editor.mockResolvedValue({ orgId: "o", client: { from: query } });
});

describe("one form at a time", () => {
  beforeEach(() => m.teams.mockResolvedValue([team]));

  it("opens the general meeting and links to the team one", async () => {
    const html = await page();
    expect(html).toContain("Crear borrador");
    expect(html).not.toContain("Crear reunión de equipo");
    expect(html).toContain('href="/cronograma/nueva?tipo=equipo"');
  });

  it("shows only the team form when asked, keeping date and origin", async () => {
    const html = await page({
      tipo: "equipo",
      date: "2026-12-06",
      volver: "calendario",
    });
    expect(html).toContain("Crear reunión de equipo");
    expect(html).not.toContain("Crear borrador");
    expect(html).toContain(
      'href="/cronograma/nueva?date=2026-12-06&amp;volver=calendario"',
    );
  });

  it("offers no choice to someone who only edits or only leads", async () => {
    m.teams.mockResolvedValue([]);
    expect(await page()).not.toContain("tipo=equipo");
    m.teams.mockResolvedValue([team]);
    m.canEdit.mockResolvedValue(false);
    const lead = await page();
    expect(lead).toContain("Crear reunión de equipo");
    expect(lead).not.toContain("tipo=equipo");
  });
});

describe("the way back", () => {
  it.each([
    [{}, "/cronograma", "Reuniones"],
    [{ volver: "inicio" }, "/inicio", "Inicio"],
    [
      { volver: "calendario", date: "2026-12-06" },
      "/calendario?month=2026-12",
      "Calendario",
    ],
    [{ volver: "https://evil.invalid" }, "/cronograma", "Reuniones"],
  ])("%o goes back to %s", async (params, href, label) => {
    const html = await page(params as Record<string, string>);
    const link = html.match(/<a class="back-link"[^]*?<\/a>/)?.[0] ?? "";
    expect(link).toContain(`href="${href}"`);
    expect(link).toContain(label);
  });
});

describe("short texts", () => {
  it("the team form says one thing and folds the rest", () => {
    const html = rehearsal();
    expect(beforeFold(html)).toContain("Armá una reunión para tu equipo.");
    expect(beforeFold(html)).not.toContain("agenda pública");
    expect(html).toContain("Cómo funciona");
    expect(html).toContain("agenda pública");
    expect(html).not.toContain("¿Desde dónde?");
    expect(html).not.toContain("2 · ");
    expect(html).toContain("¿A quién invitás?");
    expect(html).toContain("Formato día/mes/año.<");
    expect(html).toContain('aria-label="Título"');
  });

  it("still asks which team when there are several", () => {
    const html = renderToStaticMarkup(
      h(NewRehearsalForm, { teams: [team, { id: "b", name: "Música" }] }),
    );
    expect(html).toContain('aria-label="Equipo"');
  });

  it("the general form keeps its explanations folded", () => {
    const html = renderToStaticMarkup(
      h(NewMeetingForm, { types: [], series: [], templates: [] }),
    );
    for (const text of [
      "Programa · Personas · Publicar",
      "Todavía no hay plantillas.",
    ]) {
      expect(beforeFold(html)).not.toContain(text);
      expect(html).toContain(text);
    }
    expect(html).toContain("Hasta 12, una por semana.");
    expect(html).toContain('aria-label="Título"');
  });

  it("with no habitual meetings, links to where they are made", () => {
    const html = renderToStaticMarkup(
      h(NewMeetingForm, { types: [], series: [], templates: [] }),
    );
    expect(html).toContain('href="/cronograma/catalogos?volver=nueva"');
  });
});

describe("who can be invited", () => {
  const others = [team, { id: "b", name: "Música" }];

  it.each([true, false])(
    "lists the other active teams (edits meetings: %s)",
    async (canEdit) => {
      m.canEdit.mockResolvedValue(canEdit);
      m.teams.mockResolvedValue([team]);
      m.active.mockResolvedValue(others);
      const html = await page({ tipo: "equipo" });
      expect(html).toMatch(/class="team-pill"[^>]*>Música</);
      expect(html).not.toMatch(/class="team-pill"[^>]*>Programa</);
      expect(html).not.toContain('type="checkbox"');
    },
  );

  it("says so when there is nobody else to invite", () => {
    const html = rehearsal();
    expect(html).toContain("No hay otros equipos para invitar.");
    expect(html).not.toContain("recibe una invitación");
  });

  it("says the teams could not be loaded instead of hiding them", async () => {
    m.teams.mockResolvedValue([team]);
    m.active.mockRejectedValue(new Error("nope"));
    expect(await page({ tipo: "equipo" })).toContain(
      "No se pudieron cargar los equipos.",
    );
  });
});

it("the general form offers teams as pills, not a list of boxes", () => {
  const html = renderToStaticMarkup(
    h(NewMeetingForm, {
      types: [],
      series: [],
      templates: [],
      teams: [team],
    }),
  );
  expect(html).toContain("¿Qué equipos participan?");
  expect(html).toMatch(/class="team-pill"[^>]*>Programa</);
  expect(html).not.toContain('type="checkbox"');
});

it("with no active teams says where to create one, in a link that opens apart", () => {
  const html = renderToStaticMarkup(
    h(NewMeetingForm, { types: [], series: [], templates: [] }),
  );
  expect(html).toContain(
    "Todavía no hay equipos activos. Creá el primero en Mi área.",
  );
  const link = html.match(/<a[^>]*>Crear un equipo<\/a>/)?.[0] ?? "";
  expect(link).toContain('href="/mi-area/equipo"');
  expect(link).toContain('target="_blank"');
  const withTeam = renderToStaticMarkup(
    h(NewMeetingForm, {
      types: [],
      series: [],
      templates: [],
      teams: [team],
    }),
  );
  expect(withTeam).not.toContain("Todavía no hay equipos activos");
  expect(withTeam).not.toContain("Crear un equipo");
});
