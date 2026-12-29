import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn(), team: vi.fn() }));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/editor/server", () => ({ canEditMeetings: async () => false }));
vi.mock("@/app/(interno)/cronograma/[id]/equipos/[teamId]/actions", () => ({
  addTeamLink: vi.fn(),
  removeTeamLink: vi.fn(),
  saveTeamNotes: vi.fn(),
  editTeamResponsible: vi.fn(),
}));
import TeamNotes from "@/app/(interno)/cronograma/[id]/equipos/[teamId]/page";
const id = "10000000-0000-4000-8000-000000000001";
const teamId = "20000000-0000-4000-8000-000000000001";
const render = async (query: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await TeamNotes({
      params: Promise.resolve({ id, teamId }),
      searchParams: Promise.resolve(query),
    }),
  );
const block = (n: number, over: Record<string, unknown> = {}) => ({
  id: `30000000-0000-4000-8000-00000000000${n}`,
  name: `Momento ${n}`,
  notes: "",
  fieldSchema: [],
  customFields: {},
  resources: [],
  ...over,
});
const withBlocks = (blocks: unknown[], canEdit = true) =>
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_team_block_notes"
      ? {
          data: {
            meetingId: id,
            version: 1,
            title: "Reunión ficticia",
            canEdit,
            blocks,
          },
          error: null,
        }
      : { data: false, error: null },
  );
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_team_block_notes"
      ? {
          data: {
            meetingId: id,
            version: 1,
            title: "Reunión ficticia",
            blocks: [],
          },
          error: null,
        }
      : { data: false, error: null },
  );
  m.team.mockResolvedValue({ data: { name: "Sonido" }, error: null });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: m.rpc,
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: m.team }) }) }),
    },
  });
});
it("names the authorized team and retains its empty state", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_team_block_notes"
      ? {
          data: {
            meetingId: id,
            version: 1,
            title: "Reunión ficticia",
            canEdit: true,
            blocks: [],
          },
          error: null,
        }
      : { data: false, error: null },
  );
  const html = await render();
  expect(html).toContain("Contenido · Sonido");
  expect(html).toContain(
    "Esta reunión no tiene actividades asignadas a tu equipo",
  );
  expect(html).toContain(
    '<details class="page-help"><summary>Cómo funciona</summary>',
  );
});
it("lists each moment closed, saying what it already has", async () => {
  withBlocks([
    block(1, {
      notes: "Entrar con piano",
      resources: [{ id: teamId, title: "Playlist", url: null }],
    }),
    block(2),
  ]);
  const html = await render();
  expect(html).toContain("Nota cargada · 1 enlace");
  expect(html).toContain("Sin cargar");
  expect(html).not.toMatch(/<details[^>]*class="fold-row"[^>]*open/);
  // Adding a link is one more tap, not a form that is always there.
  expect(html).toContain("<summary>+ Enlace</summary>");
  expect(html.match(/Cómo funciona/g)).toHaveLength(1);
  expect(html).not.toContain("son obligatorios");
});
it("opens the moment that was just saved, and the only one there is", async () => {
  withBlocks([block(1), block(2)]);
  const saved = await render({ ok: "1", momento: "1" });
  expect(saved.match(/<details[^>]*open=""[^>]*>/g)).toHaveLength(1);
  expect(saved).toMatch(
    /open=""[^>]*><summary><span class="team-dot"[^>]*>.*?<\/span><span class="tap-row-text"><strong>Momento 2/,
  );
  withBlocks([block(1)]);
  expect(await render()).toMatch(
    /open=""[^>]*><summary><span class="team-dot"[^>]*>.*?<\/span><span class="tap-row-text"><strong>Momento 1/,
  );
});
it("calls it «Nota para el equipo» and says who reads it, while writing", async () => {
  withBlocks([block(1)]);
  const html = await render();
  expect(html).toContain('aria-label="Nota para el equipo"');
  expect(html).toContain("Puede leerla todo el equipo Sonido.");
  withBlocks([block(1)], false);
  const reading = await render();
  expect(reading).toContain("<h3>Nota para el equipo</h3>");
  expect(reading).not.toContain("Puede leerla");
});
it("goes back to the meeting, not to the list", async () => {
  withBlocks([block(1)]);
  const html = await render();
  expect(html).toContain(`href="/cronograma/${id}/ver"`);
  expect(html).toContain("Reunión ficticia");
  expect(html).not.toContain("Volver al cronograma");
});
it("en consulta (canEdit: false) no ofrece guardar y lo dice", async () => {
  const html = await render();
  expect(html).toContain("Estás viendo el contenido publicado");
  expect(html).not.toContain("Cómo funciona");
});
it("does not query the team name when the scoped RPC denies access", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  await expect(render()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  expect(m.team).not.toHaveBeenCalled();
});
it("surfaces a team lookup failure instead of inventing a title", async () => {
  m.team.mockResolvedValue({ data: null, error: { message: "network" } });
  await expect(render()).rejects.toThrow(
    "No se pudo consultar el nombre del equipo.",
  );
});
it("a refused link says why once, under the URL field, with what was typed", async () => {
  withBlocks([block(1)]);
  const html = await render({
    error: "enlace",
    titulo: "Guion",
    enlace: "http://x.com",
    momento: "0",
  });
  expect(
    html.match(/El enlace tiene que empezar con https:\/\//g),
  ).toHaveLength(1);
  expect(html).toContain('value="Guion"');
  expect(html).toContain('value="http://x.com"');
  expect(html).not.toContain("No se pudo guardar");
});

it("the back link keeps the origin the meeting was opened from", async () => {
  withBlocks([block(1)], false);
  expect(await render({ volver: "canciones" })).toContain(
    `href="/cronograma/${id}/ver?volver=canciones"`,
  );
  expect(await render({ volver: "https://example.com" })).toContain(
    `href="/cronograma/${id}/ver"`,
  );
});
