import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  PAGE_SIZE,
  groupByDay,
  historyFilters,
  historyRpcArgs,
  historyWords,
} from "../src/lib/action-history";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import History from "../src/app/(interno)/administracion/historial/page";

const team = "40000000-0000-4000-8000-000000000005";
const row = {
  at: "2026-11-01T10:05:00+00:00",
  source: "faculties",
  kind: "enabled",
  teamId: team,
  teamName: "Música",
  meetingId: null,
  meetingTitle: null,
  meetingDate: null,
  actorId: null,
  actorName: "Resp Música",
  subject: "Ana Ficticia",
  detail: { faculty: "x" },
};
const setup = (admin: boolean, history: unknown) => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission" ? { data: admin, error: null } : history,
  );
};
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
});
const render = async (q = {}) =>
  renderToStaticMarkup(await History({ searchParams: Promise.resolve(q) }));

it("shows a read failure as an error, never as an empty history", async () => {
  setup(true, { data: null, error: { message: "boom" } });
  const html = await render();
  expect(html).toContain("No se pudo cargar el historial");
  expect(html).not.toContain("No hay acciones registradas");
});

it("shows an unreadable answer as an error too", async () => {
  setup(true, { data: { total: "x" }, error: null });
  expect(await render()).toContain("No se pudo cargar el historial");
});

it("answers the shared 404 when the database says Forbidden", async () => {
  setup(false, { data: null, error: { code: "42501", message: "Forbidden" } });
  await expect(render()).rejects.toThrow("404");
});

it("lists who did what, with the admin tabs only for Administración", async () => {
  setup(true, { data: { total: 1, rows: [row] }, error: null });
  const admin = await render();
  expect(admin).toContain(
    "Resp Música habilitó una facultad a Ana Ficticia en Música",
  );
  expect(admin).toContain("Resp Música");
  expect(admin).toContain("Secciones de administración");
  setup(false, { data: { total: 1, rows: [row] }, error: null });
  const lead = await render();
  expect(lead).not.toContain("Secciones de administración");
  expect(lead).toContain("Ves las acciones de tu equipo");
});

it("says plainly when there is nothing, and offers no delete control", async () => {
  setup(true, { data: { total: 0, rows: [] }, error: null });
  const html = await render();
  expect(html).toContain("No hay acciones registradas con esos filtros");
  expect(html).not.toMatch(/Borrar|Eliminar/);
});

it("pages with the filters kept in the links", async () => {
  setup(true, {
    data: { total: PAGE_SIZE * 2 + 1, rows: [row] },
    error: null,
  });
  const html = await render({ fuente: "reuniones", pagina: "2" });
  expect(m.rpc).toHaveBeenCalledWith(
    "action_history",
    expect.objectContaining({
      p_source:
        "assignments,tasks,rehearsals,live,participation,lyrics,music,multimedia",
      p_limit: PAGE_SIZE,
      p_offset: PAGE_SIZE,
    }),
  );
  expect(html).toContain("fuente=reuniones");
  expect(html).toContain("Anterior");
  expect(html).toContain("Siguiente");
});

it("drops malformed filters before they reach the database", () => {
  const f = historyFilters({
    equipo: "no-uuid",
    fuente: "x'; drop",
    desde: "ayer",
    hasta: "2026-13-99x",
    pagina: "-4",
  });
  expect(f).toEqual({
    team: null,
    source: null,
    from: null,
    to: null,
    page: 1,
  });
  expect(historyRpcArgs("o", f)).toMatchObject({ p_from: null, p_offset: 0 });
  expect(
    historyRpcArgs(
      "o",
      historyFilters({ desde: "2026-11-01", hasta: "2026-11-02" }),
    ),
  ).toMatchObject({
    p_from: "2026-11-01T00:00:00-03:00",
    p_to: "2026-11-02T23:59:59.999-03:00",
  });
});

it("words known actions in Spanish and falls back for new ones", () => {
  expect(historyWords({ source: "tasks", kind: "cancelled" })).toBe(
    "Se canceló una tarea",
  );
  expect(historyWords({ source: "tasks", kind: "nueva" })).toBe(
    "Tareas: nueva",
  );
});

it("words the live control handover actions instead of showing internal codes", () => {
  for (const kind of [
    "control_handover",
    "control_handover_offer",
    "control_handover_decline",
  ])
    expect(historyWords({ source: "live", kind })).not.toMatch(/control_/);
});

it("groups rows by Argentine day as Hoy, Ayer and the date", () => {
  const now = Date.parse("2026-11-24T15:00:00Z");
  const at = (iso: string) => ({ ...row, at: iso });
  const groups = groupByDay(
    [
      at("2026-11-24T13:42:00Z"),
      at("2026-11-24T12:15:00Z"),
      at("2026-11-23T21:30:00Z"),
      // 01:00 UTC is still the 21st at 22:00 in Argentina.
      at("2026-11-22T01:00:00Z"),
    ],
    now,
  );
  expect(groups.map((g) => [g.label, g.rows.length])).toEqual([
    ["Hoy", 2],
    ["Ayer", 1],
    ["Sábado 21 de noviembre", 1],
  ]);
});

it("shows the filters as pills, the dates in a sheet and each day as a heading", async () => {
  setup(true, { data: { total: 1, rows: [row] }, error: null });
  const html = await render({ fuente: "personas", desde: "2026-11-01" });
  expect(html).toContain('aria-label="Tipo de acción"');
  expect(html).toMatch(
    /aria-current="page" href="[^"]*fuente=personas[^"]*">Personas/,
  );
  expect(html).toContain("<h2>Domingo 1 de noviembre</h2>");
  expect(html).toContain('id="sheet-fechas"');
  expect(html).toContain('name="fuente" value="personas"');
  expect(html).not.toContain("<table");
});

// UI celular (24/11/2026): frases con quién actuó.
import { historySentence } from "../src/lib/action-history";
it("names going back in the live meeting", () => {
  expect(historyWords({ source: "live", kind: "previous" })).toBe(
    "Se volvió a la actividad anterior en vivo",
  );
});
const base = {
  ...row,
  source: "assignments",
  kind: "created",
  actorName: "Carla",
  subject: "Paula",
  teamName: "Guitarra",
};
it.each([
  [base, "Carla asignó a Paula en Guitarra"],
  [{ ...base, subject: "Carla" }, "Carla se asignó en Guitarra"],
  [
    {
      ...base,
      kind: "changed",
      subject: "Carla",
      detail: { status: "confirmed" },
    },
    "Carla confirmó en Guitarra",
  ],
  [
    {
      ...base,
      kind: "changed",
      subject: "Carla",
      detail: { status: "unavailable" },
    },
    "Carla avisó que no puede en Guitarra",
  ],
  [
    {
      ...base,
      kind: "changed",
      subject: "Carla",
      detail: { status: "unsure" },
    },
    "Carla avisó que aún no sabe si puede en Guitarra",
  ],
  [
    { ...base, kind: "changed", detail: { status: "unavailable" } },
    "Carla marcó que Paula no puede en Guitarra",
  ],
  [
    { ...base, kind: "changed", detail: { released: true } },
    "Carla quitó a Paula de su puesto en Guitarra",
  ],
  [
    {
      ...base,
      kind: "changed",
      subject: "Carla",
      detail: { released: true },
    },
    "Carla dejó su puesto en Guitarra",
  ],
  [
    { ...base, kind: "changed", detail: {} },
    "Carla cambió la asignación de Paula en Guitarra",
  ],
  [
    { ...base, source: "accounts", kind: "deleted", teamName: null },
    "Carla eliminó una cuenta",
  ],
  [
    { ...base, source: "removals", kind: "member_removed" },
    "Carla retiró a Paula de Guitarra",
  ],
  [
    { ...base, source: "accounts", kind: "suspended", teamName: null },
    "Carla suspendió la cuenta de Paula",
  ],
  [
    { ...base, source: "lyrics", kind: "lyrics_changed", teamName: null },
    "Carla corrigió la letra de «Paula»",
  ],
  [
    { ...base, source: "lyrics", kind: "lyrics_undone", teamName: null },
    "Carla deshizo la corrección de la letra de «Paula»",
  ],
])("words an action with its author", (r, text) => {
  expect(historySentence(r)).toBe(text);
});
it("falls back to the plain words without author, subject or a known kind", () => {
  expect(historySentence({ ...base, actorName: null })).toBeNull();
  expect(historySentence({ ...base, subject: null })).toBeNull();
  expect(
    historySentence({ ...base, source: "live", kind: "start" }),
  ).toBeNull();
});
it("the page prints the sentence, and the plain words when there is none", async () => {
  setup(true, {
    data: {
      total: 2,
      rows: [
        { ...base, at: "2026-11-01T10:05:00+00:00" },
        { ...base, actorName: null, at: "2026-11-01T10:04:00+00:00" },
      ],
    },
    error: null,
  });
  const html = renderToStaticMarkup(
    await History({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("Carla asignó a Paula en Guitarra");
  expect(html).toContain("Se creó una asignación · Paula");
});

it("offers four pills, each gathering its types, and no pill per type", async () => {
  setup(true, { data: { total: 1, rows: [row] }, error: null });
  const html = await render();
  for (const label of ["Todo", "Reuniones", "Personas", "Accesos"])
    expect(html).toContain(`>${label}</a>`);
  expect(html).not.toContain(">Asignaciones</a>");
  expect(
    historyRpcArgs("o", historyFilters({ fuente: "accesos" })).p_source,
  ).toBe("notes");
  expect(historyRpcArgs("o", historyFilters({})).p_source).toBeNull();
  // An old link to a single type is dropped, not sent to the database.
  expect(historyFilters({ fuente: "tasks" }).source).toBeNull();
});

it("words every Música and Multimedia change and groups them in «Reuniones»", () => {
  const kinds = [
    "music:song_added",
    "music:song_deleted",
    "music:song_media_changed",
    "music:song_details_changed",
    "music:chords_saved",
    "music:song_note_saved",
    "music:repertoire_saved",
    "music:lead_voices_saved",
    "music:worship_team_saved",
    "music:worship_note_saved",
    "music:advance_saved",
    "music:advance_chosen",
    "music:advance_retried",
    "music:link_added",
    "music:link_removed",
    "multimedia:material_prepared",
    "multimedia:lyrics_reviewed",
    "multimedia:propresenter_updated",
    "multimedia:link_added",
    "multimedia:link_removed",
  ];
  for (const k of kinds) {
    const [source, kind] = k.split(":");
    expect(historyWords({ source, kind })).toMatch(/^Se /);
  }
  expect(
    historyRpcArgs("o", historyFilters({ fuente: "reuniones" })).p_source,
  ).toMatch(/music,multimedia/);
  expect(
    historySentence({
      ...base,
      source: "music",
      kind: "chords_saved",
      subject: "Canción X",
    }),
  ).toBe("Carla guardó el cifrado de «Canción X»");
});
