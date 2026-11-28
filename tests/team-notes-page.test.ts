import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn(), team: vi.fn() }));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/app/(interno)/cronograma/[id]/equipos/[teamId]/actions", () => ({
  addTeamLink: vi.fn(),
  removeTeamLink: vi.fn(),
  saveTeamNotes: vi.fn(),
  editTeamResponsible: vi.fn(),
}));
import TeamNotes from "@/app/(interno)/cronograma/[id]/equipos/[teamId]/page";
const id = "10000000-0000-4000-8000-000000000001";
const teamId = "20000000-0000-4000-8000-000000000001";
const render = async () =>
  renderToStaticMarkup(
    await TeamNotes({
      params: Promise.resolve({ id, teamId }),
      searchParams: Promise.resolve({}),
    }),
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
  expect(html).toContain("Esta reunión no tiene bloques asignados a tu equipo");
  expect(html).toContain(
    '<details class="page-help"><summary>Guardar crea un borrador',
  );
});
it("en consulta (canEdit: false) no ofrece guardar y lo dice", async () => {
  const html = await render();
  expect(html).toContain("Estás viendo el contenido publicado");
  expect(html).not.toContain("Guardar crea un borrador");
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
