import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  nav: vi.fn(),
  access: vi.fn(),
  notes: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/meeting-nav", () => ({ loadPersonasNav: m.nav }));
vi.mock("@/lib/staffing/team-notes-board", () => ({
  loadTeamNotes: m.notes,
}));

import { ProgramaTeamContent } from "../src/components/meeting/programa-team-content";

const id = "11111111-1111-4111-8111-111111111111";
const musica = "22222222-2222-4222-8222-222222222222";
const sonido = "33333333-3333-4333-8333-333333333333";
const draw = async () =>
  renderToStaticMarkup(await ProgramaTeamContent({ id }));
const loaded = (teams: { id: string; name: string }[]) => ({
  kind: "loaded",
  data: { teams },
});

beforeEach(() => {
  m.nav.mockReset();
  m.access.mockReset().mockResolvedValue({ state: "approved" });
  m.notes.mockReset();
});

describe("Programa: contenido por equipo", () => {
  it("lista cada equipo con sus bloques y enlaza a la página del equipo", async () => {
    m.nav.mockResolvedValue(
      loaded([
        { id: musica, name: "Música" },
        { id: sonido, name: "Sonido" },
      ]),
    );
    m.notes.mockImplementation(async (_a, _id, team: string) => ({
      snapshot: { blocks: team === musica ? [{}, {}] : [{}] },
    }));
    const html = await draw();
    expect(html).toContain("Contenido por equipo");
    expect(html).toContain("2 bloques");
    expect(html).toContain("1 bloque<");
    expect(html).toContain(`href="/cronograma/${id}/equipos/${musica}"`);
    expect(html).toContain(`href="/cronograma/${id}/equipos/${sonido}"`);
  });

  it("no dibuja nada sin equipos, y omite el equipo cuya lectura no responde", async () => {
    m.nav.mockResolvedValue(loaded([]));
    expect(await draw()).toBe("");
    m.nav.mockResolvedValue(
      loaded([
        { id: musica, name: "Música" },
        { id: sonido, name: "Sonido" },
      ]),
    );
    m.notes.mockImplementation(async (_a, _id, team: string) =>
      team === musica ? { snapshot: { blocks: [] } } : null,
    );
    const html = await draw();
    expect(html).toContain("Música");
    expect(html).not.toContain("Sonido");
  });
});
