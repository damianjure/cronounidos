import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  context: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/editor/server", () => ({ editorContext: m.context }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
}));
import { withCode } from "./helpers/db-error-variants";
import {
  saveCatalogItem,
  setSeriesArchived,
} from "../src/app/(interno)/cronograma/contenidos/actions";
function song() {
  const f = new FormData();
  f.set("kind", "songs");
  f.set("title", "Canción ficticia");
  f.set("artist", "Grupo QA");
  f.set("active", "on");
  return f;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.context.mockResolvedValue({
    orgId: "org",
    client: { from: m.from, rpc: m.rpc },
  });
  m.from.mockReturnValue({ insert: m.insert });
  m.insert.mockResolvedValue({ error: null });
});
it.each([
  ["spotifyUrl", "https://example.invalid/song"],
  ["youtubeUrl", "https://example.invalid/video"],
])(
  "associates invalid provider with %s before mutation",
  async (field, value) => {
    const f = song();
    f.set(field, value);
    expect(await saveCatalogItem({ message: "" }, f)).toMatchObject({
      fieldErrors: { [field]: expect.any(String) },
    });
    expect(m.context).not.toHaveBeenCalled();
    expect(m.insert).not.toHaveBeenCalled();
  },
);
it("associates blank title without mutation", async () => {
  const f = song();
  f.set("title", "  ");
  expect(await saveCatalogItem({ message: "" }, f)).toMatchObject({
    fieldErrors: { title: expect.any(String) },
  });
  expect(m.from).not.toHaveBeenCalled();
});
it("returns a recoverable database failure without private details", async () => {
  m.insert.mockResolvedValue({ error: { message: "private SQL detail" } });
  const result = await saveCatalogItem({ message: "" }, song());
  expect(result).toEqual({
    message: expect.stringContaining("Tus datos siguen acá"),
  });
  expect(JSON.stringify(result)).not.toContain("private SQL");
});
it("does not bypass editor permission failure", async () => {
  m.context.mockRejectedValue(Error("permission denied"));
  // CRONO-5: the refusal travels as a message (a throw would reach the client
  // as React's generic error) and nothing is written.
  await expect(saveCatalogItem({ message: "" }, song())).resolves.toEqual({
    message: "permission denied",
  });
  expect(m.from).not.toHaveBeenCalled();
});
it("revalidates successful insert in place and keeps org isolation", async () => {
  expect(await saveCatalogItem({ message: "" }, song())).toEqual({
    ok: true,
    message: "Catálogo actualizado.",
  });
  expect(m.insert).toHaveBeenCalledWith(
    expect.objectContaining({ org_id: "org", title: "Canción ficticia" }),
  );
  expect(m.revalidate).toHaveBeenCalledWith("/canciones");
});
it("keeps guarded RPC for URL resource edits and returns its failure", async () => {
  const f = new FormData();
  f.set("kind", "resources");
  f.set("id", "00000000-0000-4000-8000-000000000001");
  f.set("title", "Recurso QA");
  f.set("url", "https://example.invalid/file");
  f.set("resourceType", "document");
  m.rpc.mockResolvedValue({
    error: { message: "resource linked/private detail" },
  });
  expect(await saveCatalogItem({ message: "" }, f)).toMatchObject({
    message: expect.stringContaining("Tus datos siguen acá"),
  });
  expect(m.rpc).toHaveBeenCalledWith(
    "update_unlinked_url_resource",
    expect.objectContaining({ p_resource: f.get("id") }),
  );
  expect(m.from).not.toHaveBeenCalled();
});

import {
  deleteMeetingType,
  saveBlockType,
  saveMeetingBase,
  saveMeetingType,
  applyTemplateSelected,
  deleteBlockTemplate,
} from "../src/app/(interno)/cronograma/catalogos/actions";
const form = (values: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(values))
    for (const one of Array.isArray(v) ? v : [v]) f.append(k, one);
  return f;
};
const names = (rows: { id: string; name: string }[]) => ({
  select: () => ({ eq: async () => ({ data: rows, error: null }) }),
});
const redirected = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (e) {
    return (e as Error).message;
  }
  return "";
};
it("creating a meeting type inserts it for the organization and refreshes «Nueva reunión»", async () => {
  const insert = vi.fn().mockResolvedValue({ error: null });
  m.from.mockReturnValue({ ...names([]), insert });
  const to = await redirected(() => saveMeetingType(form({ name: "Culto" })));
  expect(m.from).toHaveBeenCalledWith("meeting_types");
  expect(insert).toHaveBeenCalledWith(
    expect.objectContaining({
      org_id: "org",
      name: "Culto",
      color: expect.stringMatching(/^#[0-9a-fA-F]{6}$/),
    }),
  );
  expect(m.revalidate).toHaveBeenCalledWith("/cronograma/nueva");
  expect(to).toContain("tipoReunion=1");
});
it("a meeting type needs a real name and deleting one in use is reported", async () => {
  const insert = vi.fn();
  m.from.mockReturnValue({ insert });
  // The sheet stays open with what was typed: the error is returned, not a
  // redirect (role test of «Ajustes», faults 3 to 5).
  expect(await saveMeetingType(form({ name: "x" }))).toEqual({
    message: "Escribí un nombre de al menos 2 letras.",
  });
  expect(insert).not.toHaveBeenCalled();
  const maybeSingle = vi
    .fn()
    .mockResolvedValue({ data: null, error: { code: "23503" } });
  m.from.mockReturnValue({
    delete: () => ({
      eq: () => ({ eq: () => ({ select: () => ({ maybeSingle }) }) }),
    }),
  });
  expect(
    await redirected(() =>
      deleteMeetingType(
        form({ id: "00000000-0000-4000-8000-0000000000e1", confirmed: "1" }),
      ),
    ),
  ).toContain("error=uso");
});
it("a base is saved through the RPC with its weekdays and time", async () => {
  m.from.mockReturnValue(names([]));
  m.rpc.mockResolvedValue({ data: "id", error: null });
  const to = await redirected(() =>
    saveMeetingBase(
      form({ name: "Domingo", weekday: ["0", "3"], start: "10:00" }),
    ),
  );
  expect(m.rpc).toHaveBeenCalledWith("save_meeting_base", {
    p_org: "org",
    p_id: null,
    p_team: null,
    p_name: "Domingo",
    p_weekdays: [0, 3],
    p_start: "10:00",
  });
  expect(to).toContain("base=1");
  expect(
    await saveMeetingBase(form({ name: "Sin días", start: "10:00" })),
  ).toEqual({ message: "Elegí al menos un día." });
  expect(
    await saveMeetingBase(form({ name: "  ", weekday: ["0"], start: "10:00" })),
  ).toEqual({ message: "Escribí un nombre." });
});
it("renaming a whole series that includes private meetings points to Administración", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "CU312", message: "Series has private meetings" },
  });
  const f = new FormData();
  f.set("kind", "series");
  f.set("id", "00000000-0000-4000-8000-0000000000e2");
  f.set("title", "Nueva");
  f.set("expectedCount", "3");
  expect(await saveCatalogItem({ message: "" }, f)).toMatchObject({
    message: "Para cambiar esta serie completa, contactá a Admin.",
  });
});
it("renombrar una serie desde Contenidos usa el conteo que vio la persona, no uno releído (CRONO-7)", async () => {
  m.rpc.mockResolvedValue({ data: null, error: null });
  const f = new FormData();
  f.set("kind", "series");
  f.set("id", "00000000-0000-4000-8000-0000000000e3");
  f.set("title", "Serie renombrada");
  f.set("expectedCount", "3");
  await saveCatalogItem({ message: "" }, f).catch(() => undefined);
  expect(m.rpc).toHaveBeenCalledWith(
    "rename_series",
    expect.objectContaining({ p_expected_count: 3 }),
  );
  expect(m.rpc).not.toHaveBeenCalledWith("series_summary", expect.anything());
});
it("sin el conteo visto, renombrar una serie falla cerrado y no llama a la base (CRONO-7)", async () => {
  const f = new FormData();
  f.set("kind", "series");
  f.set("id", "00000000-0000-4000-8000-0000000000e3");
  f.set("title", "Serie renombrada");
  const result = await saveCatalogItem({ message: "" }, f);
  expect(result.message).toMatch(/abrir la serie/);
  expect(m.rpc).not.toHaveBeenCalled();
});

const seriesForm = () => {
  const f = new FormData();
  f.set("kind", "series");
  f.set("id", "00000000-0000-4000-8000-0000000000e4");
  f.set("title", "Serie");
  f.set("expectedCount", "2");
  return f;
};
it.each([
  ["Series name taken", "Ya existe otra serie con ese nombre."],
  ["Series changed", "La serie cambió. Recargá la página y probá de nuevo."],
])("a refused series rename says why (%s)", async (error, message) => {
  m.rpc.mockResolvedValue({ data: null, error: withCode(error) });
  expect(await saveCatalogItem({ message: "" }, seriesForm())).toMatchObject({
    message,
  });
});
it("archives a series through the RPC and reports a refusal as permission", async () => {
  const id = "00000000-0000-4000-8000-0000000000e4";
  m.rpc.mockResolvedValue({ data: null, error: null });
  expect(
    await redirected(() => setSeriesArchived(form({ id, archived: "yes" }))),
  ).toContain("ok=1");
  expect(m.rpc).toHaveBeenCalledWith("set_series_archived", {
    p_series: id,
    p_archived: true,
  });
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  expect(
    await redirected(() => setSeriesArchived(form({ id, archived: "no" }))),
  ).toContain("error=permiso");
});

const OWN = "00000000-0000-4000-8000-0000000000f1";
const OTHER = "00000000-0000-4000-8000-0000000000f2";
const existing = [
  { id: OWN, name: "Oración" },
  { id: OTHER, name: "Culto" },
];
it.each([
  ["meeting type", () => saveMeetingType(form({ name: " culto " }))],
  [
    "renamed meeting type",
    () => saveMeetingType(form({ id: OWN, name: "CULTO" })),
  ],
  ["activity type", () => saveBlockType(form({ name: "Culto" }))],
  [
    "renamed activity type",
    () => saveBlockType(form({ id: OWN, name: "culto", version: "1" })),
  ],
])("refuses a repeated name for a %s", async (_label, run) => {
  const insert = vi.fn();
  const update = vi.fn();
  m.from.mockReturnValue({ ...names(existing), insert, update });
  expect(await run()).toEqual({
    message: "Ya hay un tipo con ese nombre. Elegí otro.",
  });
  expect(insert).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});
it("still saves a type that keeps a name already repeated", async () => {
  const done = { eq: () => ({ eq: async () => ({ error: null }) }) };
  const update = vi.fn(() => done);
  m.from.mockReturnValue({
    ...names([...existing, { id: OTHER + "x", name: "Oración" }]),
    update,
  });
  expect(
    await redirected(() => saveMeetingType(form({ id: OWN, name: "Oración" }))),
  ).toContain("tipoReunion=1");
  expect(update).toHaveBeenCalled();
});

it("refuses a habitual meeting repeated in name, days, time and scope", async () => {
  const row = {
    id: "00000000-0000-4000-8000-0000000000f1",
    name: "Domingo",
    team_id: null,
    weekdays: [3, 0],
    start_local_time: "10:00:00",
    archived_at: null,
  };
  m.from.mockReturnValue(names([row] as never));
  const values = { name: " domingo ", weekday: ["0", "3"], start: "10:00" };
  expect(await saveMeetingBase(form(values))).toEqual({
    message: "Ya hay una reunión habitual con ese nombre, días y hora.",
  });
  expect(m.rpc).not.toHaveBeenCalled();
  // keeping its own data, or another time, is allowed
  m.rpc.mockResolvedValue({ data: "id", error: null });
  await redirected(() => saveMeetingBase(form({ ...values, id: row.id })));
  await redirected(() => saveMeetingBase(form({ ...values, start: "18:00" })));
  expect(m.rpc).toHaveBeenCalledTimes(2);
});

it("says what is missing when applying a template", async () => {
  const id = "00000000-0000-4000-8000-0000000000f1";
  const base = { id, version: "1", confirm: "yes" };
  expect(await applyTemplateSelected(form(base))).toEqual({
    message: "Elegí una reunión.",
  });
  expect(
    await applyTemplateSelected(
      form({ id, version: "1", targets: [`${id}:1`] }),
    ),
  ).toEqual({ message: "Confirmá el cambio para continuar." });
  expect(m.rpc).not.toHaveBeenCalled();
});
it("returns to the activity types tab after deleting a block template", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
  const f = form({ id: "00000000-0000-4000-8000-0000000000f1" });
  f.set("confirmed", "1");
  expect(await redirected(() => deleteBlockTemplate(f))).toContain(
    "vista=tipos&error=guardar",
  );
});

function newSeries(title: string) {
  const f = new FormData();
  f.set("kind", "series");
  f.set("title", title);
  return f;
}
function seriesTable(existing: { id: string; title: string }[]) {
  const chain: Record<string, unknown> = {
    then: (done: (v: unknown) => unknown) =>
      done({ data: existing, error: null }),
  };
  chain.select = () => chain;
  chain.eq = () => chain;
  return chain;
}

it("S9: adding a series whose title already exists says so and creates nothing", async () => {
  m.from.mockReturnValue(seriesTable([{ id: "s1", title: "Fe y vida" }]));
  m.rpc.mockResolvedValue({ data: "s1", error: null });
  const result = await saveCatalogItem(
    { message: "" },
    newSeries("  fe Y VIDA "),
  );
  expect(result.ok).toBeUndefined();
  expect(result.message).toBe("Ya existe una serie con ese nombre.");
  expect(m.rpc).not.toHaveBeenCalled();
});

it("S9: adding a new series still creates it through find_or_create_series", async () => {
  m.from.mockReturnValue(seriesTable([{ id: "s1", title: "Fe y vida" }]));
  m.rpc.mockResolvedValue({ data: "s2", error: null });
  expect(await saveCatalogItem({ message: "" }, newSeries("Otra"))).toEqual({
    ok: true,
    message: "Catálogo actualizado.",
  });
  expect(m.rpc).toHaveBeenCalledWith("find_or_create_series", {
    p_org: "org",
    p_name: "Otra",
  });
});

// Tanda 4: Ajustes also stores what the usual meeting brings.
it("saves a usual meeting with its title, type, template and teams", async () => {
  m.from.mockReturnValue(names([]) as never);
  m.rpc.mockResolvedValue({ data: "id", error: null });
  const team = "00000000-0000-4000-8000-0000000000a1";
  const template = "00000000-0000-4000-8000-0000000000a2";
  await redirected(() =>
    saveMeetingBase(
      form({
        name: "Domingo",
        weekday: ["0"],
        start: "10:00",
        defaults: "1",
        meetingTitle: " Celebración ",
        meetingTypeId: "",
        templateId: template,
        teamIds: [team],
      }),
    ),
  );
  expect(m.rpc).toHaveBeenCalledWith("save_usual_meeting", {
    p_org: "org",
    p_id: null,
    p_team: null,
    p_name: "Domingo",
    p_weekdays: [0],
    p_start: "10:00",
    p_title: "Celebración",
    p_type: null,
    p_template: template,
    p_teams: [team],
  });
});
