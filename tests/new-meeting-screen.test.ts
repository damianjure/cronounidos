import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  canEdit: vi.fn(),
  editor: vi.fn(),
  teams: vi.fn(),
  active: vi.fn(),
  templates: vi.fn(),
}));
vi.mock("@/app/(interno)/cronograma/nueva/preview-actions", () => ({
  creationPreview: vi.fn(),
  meetingsOnDay: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/editor/server", () => ({
  canEditMeetings: m.canEdit,
  editorContext: m.editor,
  managesTemplates: m.templates,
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

describe("the ready-made example, while there is no template", () => {
  it("is offered only to who may keep templates", async () => {
    m.templates.mockResolvedValue(true);
    expect(await page()).toContain("Ejemplo «Culto dominical»");
    expect(await page({ ejemplo: "1" })).toContain(
      '<input type="hidden" name="example" value="1"/>',
    );
    m.templates.mockResolvedValue(false);
    const html = await page({ ejemplo: "1" });
    expect(html).not.toContain("Ejemplo «");
    expect(html).not.toContain('name="example"');
    expect(html).toContain("Crear borrador");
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
    expect(beforeFold(html)).not.toMatch(/enlace\s+público/);
    expect(html).toContain("Cómo funciona");
    expect(html).toMatch(/enlace\s+público/);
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
      "Armás el programa, sumás a las personas y la publicás.",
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
    "Todavía no hay equipos activos. Creá el primero en Equipo.",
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

describe("what «En blanco» receives", () => {
  const meeting = (id: string, title: string, date: string) => ({
    id,
    title,
    date,
    start_local_time: "10:00:00",
    base_id: null,
  });
  /** One answer per table; the meetings are read past first, then ahead. */
  const reads = (
    past: { data: unknown; error: unknown },
    ahead: { data: unknown; error: unknown },
    invited: { data: unknown; error: unknown },
  ) => {
    const asked: string[] = [];
    m.editor.mockResolvedValue({
      orgId: "o",
      client: {
        from: (table: string) => {
          const chain = query();
          let answer: unknown = { data: [], error: null };
          if (table === "teams")
            answer = {
              data: [
                { id: "mus", name: "Música" },
                { id: "son", name: "Sonido" },
              ],
              error: null,
            };
          if (table === "meeting_teams") {
            answer = invited;
            chain.eq = (_: string, value: string) => {
              asked.push(value);
              return chain;
            };
          }
          if (table === "meetings") {
            chain.lte = () => ((answer = past), chain);
            chain.gt = () => ((answer = ahead), chain);
          }
          chain.then = (done: (v: unknown) => unknown) => done(answer);
          return chain;
        },
      },
    });
    return asked;
  };
  const blank = async () => {
    const screen = await NewMeeting({ searchParams: Promise.resolve({}) });
    return (screen.props as { blank: Record<string, unknown> | null }).blank;
  };
  const ok = (data: unknown) => ({ data, error: null });

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-24T15:00:00Z") });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("the next free date and the active teams of the last meeting", async () => {
    const asked = reads(
      ok([meeting("last", "Culto de ejemplo", "2026-12-20")]),
      ok([meeting("next", "Otro", "2026-12-27")]),
      ok([{ team_id: "mus" }, { team_id: "ya-no-activo" }]),
    );
    expect(await blank()).toMatchObject({
      from: "Culto de ejemplo",
      date: "2027-01-03",
      teamIds: ["mus"],
    });
    expect(asked).toContain("last");
  });

  it("a failed read of the teams still proposes the date", async () => {
    reads(ok([meeting("last", "Culto de ejemplo", "2026-12-20")]), ok([]), {
      data: null,
      error: { message: "x" },
    });
    expect(await blank()).toMatchObject({ date: "2026-12-27", teamIds: [] });
  });

  it("proposes nothing when the taken days could not be read", async () => {
    reads(
      ok([meeting("last", "Culto de ejemplo", "2026-12-20")]),
      { data: null, error: { message: "x" } },
      ok([]),
    );
    expect(await blank()).toBeNull();
  });

  it("proposes nothing without a previous meeting", async () => {
    reads(ok([]), ok([]), ok([]));
    expect(await blank()).toBeNull();
  });
});
