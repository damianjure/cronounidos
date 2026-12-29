import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  led: vi.fn(),
}));
vi.mock("@/lib/rehearsal-meeting", () => ({ loadMyResponsibleTeams: m.led }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("notFound");
  },
}));
import Coverage from "../src/app/(interno)/cobertura/page";
import { noPostsText } from "@/lib/staffing/coverage";

const uid = (n: number) =>
  `30000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const MEETING_SOON = uid(1);
const MEETING_CRITICAL = uid(2);
const MEETING_DONE = uid(3);
const meeting = (id: string, title: string, date: string) => ({
  id,
  title,
  date,
  draft: false,
  hasDraftChanges: false,
  typeName: null,
  typeColor: "#336699",
  total: 0,
  confirmed: 0,
  pending: 0,
  unavailable: 0,
  vacant: 0,
  criticalMissing: false,
});
const row = (
  meetingId: string,
  n: number,
  priority: "critical" | "required" | "optional",
  status: "pending" | "confirmed" | "unavailable" | "unsure" | null,
) => ({
  meetingId,
  teamId: uid(100),
  teamName: "Música",
  roleId: uid(200 + n),
  roleName: `Rol ${n}`,
  priority,
  status,
});
// Dates far in the future so «Para atender» (today onwards) never drops them.
const meetings = [
  meeting(MEETING_SOON, "Culto temprano", "2099-12-06"),
  meeting(MEETING_CRITICAL, "Culto central", "2099-12-13"),
  meeting(MEETING_DONE, "Culto cerrado", "2099-12-20"),
];
// Required: 8 posts. Confirmed 4, pending 2 (one «aún no lo sé»), 1 can't, 1 vacant.
const matrix = [
  row(MEETING_SOON, 1, "required", "confirmed"),
  row(MEETING_SOON, 2, "required", "pending"),
  row(MEETING_SOON, 3, "required", "unavailable"),
  row(MEETING_CRITICAL, 4, "critical", "unsure"),
  row(MEETING_CRITICAL, 5, "required", "confirmed"),
  row(MEETING_CRITICAL, 6, "required", null),
  row(MEETING_DONE, 7, "required", "confirmed"),
  row(MEETING_DONE, 8, "required", "confirmed"),
  row(MEETING_DONE, 9, "optional", null),
];

function setup(over: { scope?: string; rows?: unknown[] } = {}) {
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "calendar_overview")
      return { data: { meetings, upcoming: [] }, error: null };
    if (name === "coverage_matrix")
      return { data: over.rows ?? matrix, error: null };
    if (name === "coverage_scope")
      return { data: over.scope ?? "org", error: null };
    return { data: [], error: null };
  });
}
const draw = async (query: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await Coverage({
      searchParams: Promise.resolve({ month: "2099-12", ...query }),
    }),
  );
beforeEach(() => {
  vi.resetAllMocks();
  m.led.mockResolvedValue([{ id: "t", name: "Música" }]);
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: { rpc: m.rpc },
  });
  setup();
});

describe("Cobertura (S1, S3)", () => {
  it("has one view: «Calendario · Cobertura» and the title says Cobertura", async () => {
    const html = await draw();
    expect(html).toContain(">Calendario<");
    expect(html).toContain(">Cobertura<");
    expect(html).not.toContain(">Puestos<");
    expect(html).not.toContain(">Personas<");
    const page = await import("../src/app/(interno)/cobertura/page");
    expect(page.metadata.title).toBe("Cobertura");
  });

  it("counts only what can still be completed, never a finished meeting", async () => {
    m.rpc.mockImplementation(async (name: string) => ({
      data:
        name === "calendar_overview"
          ? {
              meetings: [
                ...meetings.slice(1),
                { ...meetings[0], finished: true },
              ],
              upcoming: [],
            }
          : name === "coverage_matrix"
            ? matrix
            : name === "coverage_scope"
              ? "org"
              : [],
      error: null,
    }));
    const html = await draw();
    expect(html).toContain("Culto central");
    expect(html).not.toContain("Culto temprano");
  });

  it("says the month in one line under the navigation", async () => {
    const html = await draw();
    // 8 required: 4 confirmed; unavailable 1; pending = 8 - 4 - 1 = 3 (the
    // pending, the «aún no lo sé» and the vacant post).
    expect(html).toContain("<strong>4 de 8 confirmados</strong>");
    expect(html).toContain("<span>3 pendientes · 1 no puede</span>");
    // The bar draws the same half the words say.
    expect(html).toContain("width:50%");
    expect(html).not.toContain("sin responder");
    expect(html).not.toContain("coverage-facts");
  });

  it("keeps «de tu equipo» for a team Responsable", async () => {
    setup({ scope: "team" });
    const html = await draw();
    expect(html).toContain("<strong>4 de 8 confirmados de tu equipo</strong>");
    setup({ scope: "org" });
    expect(await draw()).not.toContain("de tu equipo");
  });

  it("«Para atender» lists every meeting with gaps, critical first, no «Ver las N»", async () => {
    const html = await draw();
    expect(html).not.toContain("Ver las");
    expect(html).not.toContain("attention-more");
    const critical = html.indexOf("Culto central");
    const soon = html.indexOf("Culto temprano");
    expect(critical).toBeGreaterThan(-1);
    expect(soon).toBeGreaterThan(critical);
    // The fully confirmed meeting is not an attention row (its title only
    // shows inside the folded table, as a column header).
    const attention = html.slice(
      html.indexOf("Para atender"),
      html.indexOf("Ver el mes en tabla"),
    );
    expect(attention).not.toContain("Culto cerrado");
    for (const id of [MEETING_CRITICAL, MEETING_SOON])
      expect(attention).toContain(
        `href="/cronograma/${id}/personas?volver=puestos"`,
      );
  });

  it("lists all rows even when there are more than five", async () => {
    const many = Array.from({ length: 7 }, (_, i) =>
      meeting(uid(50 + i), `Reunión ${i}`, `2099-12-${String(10 + i)}`),
    );
    m.rpc.mockImplementation(async (name: string) => {
      if (name === "calendar_overview")
        return { data: { meetings: many, upcoming: [] }, error: null };
      if (name === "coverage_matrix")
        return {
          data: many.map((x, i) => row(x.id, i, "required", "pending")),
          error: null,
        };
      if (name === "coverage_scope") return { data: "org", error: null };
      return { data: [], error: null };
    });
    const html = await draw();
    for (const x of many) expect(html).toContain(x.title);
    expect(html).not.toContain("Ver las");
  });

  it("says «Todo confirmado.» when nothing is left", async () => {
    setup({ rows: matrix.filter((r) => r.meetingId === MEETING_DONE) });
    const html = await draw();
    expect(html).toContain("Todo confirmado.");
  });
});

// Audit 29/12/2026: a Responsable without posts read «0 de 0 confirmados» and
// «Todo confirmado.».
describe("Cobertura sin puestos en el mes", () => {
  const summary = async () => {
    const html = await draw();
    return html.slice(0, html.indexOf("Ver el mes en tabla"));
  };
  it.each([
    ["team", 1, "Tu equipo no tiene puestos este mes."],
    ["team", 2, "Tus equipos no tienen puestos este mes."],
    ["all", 2, "No hay puestos este mes."],
  ])("%s, %i equipo(s): «%s»", async (scope, teams, text) => {
    setup({ scope, rows: [] });
    m.led.mockResolvedValue(Array(teams).fill({ id: "t", name: "Música" }));
    const html = await summary();
    expect(html).toContain(text);
    expect(html).not.toContain("0 de 0");
    expect(html).not.toContain("Todo confirmado");
    expect(html).not.toContain("Para atender");
  });
  it("a failed read of the teams does not break the screen", async () => {
    setup({ scope: "team", rows: [] });
    m.led.mockRejectedValue(new Error("x"));
    expect(await summary()).toContain("Tu equipo no tiene puestos este mes.");
  });
  it("does not deny optional posts nor the ones of a finished meeting", () => {
    const text = (had: boolean, optional: boolean) =>
      noPostsText({ teams: 1, had, optional });
    expect(text(false, true)).toBe(
      "Tu equipo no tiene puestos requeridos este mes.",
    );
    expect(text(true, false)).toBe("Tu equipo no tiene más puestos este mes.");
  });
});

describe("Cobertura: la tabla del mes (S4)", () => {
  it("goes in a closed fold «Ver el mes en tabla»", async () => {
    const html = await draw();
    expect(html).toMatch(
      /<details(?![^>]*\bopen\b)[^>]*>\s*<summary>[^<]*Ver el mes en tabla/,
    );
  });

  it("its meeting links open Personas of the meeting, never the read-only view", async () => {
    const html = await draw();
    expect(html).not.toContain("/ver?volver=puestos");
    const table = html.slice(html.indexOf("Ver el mes en tabla"));
    expect(table).toContain(
      `href="/cronograma/${MEETING_SOON}/personas?volver=puestos"`,
    );
  });

  it("a meeting with no posts opens Personas as well", async () => {
    setup({ rows: [] });
    const html = await draw();
    expect(html).not.toContain("/ver?volver=puestos");
  });
});
