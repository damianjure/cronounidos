import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/editor/server", () => {
  const context = async () => ({ client: { rpc: m.rpc, from: m.from } });
  return { editorContext: context, meetingEditorContext: context };
});
import { unreadableTable } from "./helpers/unreadable-table";
import { loadPublishCheck } from "../src/app/(interno)/cronograma/actions";

const id = "11111111-1111-4111-8111-111111111111";
// Tables the case does not set cannot be read: only the summary is under test.
beforeEach(() => {
  vi.resetAllMocks();
  m.from.mockImplementation(unreadableTable);
});
const summary = {
  recipients: 3,
  positions: { unassigned: 1, pending: 2, criticalUnassigned: 0 },
};
const overlap = (justification: string | null) => ({
  fingerprint: "a".repeat(32),
  personName: "Ana Ficticia",
  startsAt: "2026-12-20T13:00:00+00:00",
  endsAt: "2026-12-20T14:00:00+00:00",
  description: "Puesto de reunión / Puesto de reunión",
  canExcept: true,
  justification,
});
const answers = (conflicts: { data: unknown; error: unknown }) =>
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_staffing_conflicts"
      ? conflicts
      : { data: summary, error: null },
  );
it("devuelve destinatarios, pendientes y solapamientos sin excepción", async () => {
  answers({ data: [overlap(null), overlap("Motivo ficticio")], error: null });
  expect((await loadPublishCheck(id)).preview).toEqual({
    ok: true,
    preview: { ...summary, overlaps: 1 },
  });
});
it("sin permiso para ver solapamientos no los inventa", async () => {
  answers({ data: null, error: { code: "42501", message: "Forbidden" } });
  expect((await loadPublishCheck(id)).preview).toEqual({
    ok: true,
    preview: summary,
  });
});
it("si no puede leer los solapamientos pide reintentar", async () => {
  answers({ data: null, error: { message: "boom" } });
  expect((await loadPublishCheck(id)).preview).toMatchObject({ ok: false });
});
it("una lectura fallida pide reintentar y no inventa ceros", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
  const r = (await loadPublishCheck(id)).preview;
  expect(r).toMatchObject({ ok: false });
  expect((r as { message: string }).message).toContain("Reintentá");
  m.rpc.mockResolvedValue({ data: { recipients: "x" }, error: null });
  expect((await loadPublishCheck(id)).preview).toMatchObject({ ok: false });
});
it("sin permiso de planificar no se bloquea: avisa con «forbidden»", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  expect((await loadPublishCheck(id)).preview).toEqual({
    ok: false,
    message: "forbidden",
  });
  expect((await loadPublishCheck("x")).preview).toMatchObject({ ok: false });
});

// 18/12/2026: «<equipos> sin puestos» = equipos de la reunión sin ningún puesto.
const tables = (rows: Record<string, { data: unknown; error: unknown }>) =>
  m.from.mockImplementation((table: string) => ({
    select: () =>
      table in rows ? { eq: async () => rows[table] } : unreadableTable(),
  }));
const noClashes = () => answers({ data: [], error: null });
it("lista los equipos de la reunión que no tienen ningún puesto, por nombre", async () => {
  noClashes();
  tables({
    meeting_teams: {
      data: [
        { team_id: "t1", teams: { name: "Sonido" } },
        { team_id: "t2", teams: { name: "Música" } },
        { team_id: "t3", teams: { name: "Programa" } },
      ],
      error: null,
    },
    meeting_required_positions: { data: [{ team_id: "t2" }], error: null },
  });
  expect((await loadPublishCheck(id)).preview).toEqual({
    ok: true,
    preview: {
      ...summary,
      overlaps: 0,
      teamsWithoutPositions: ["Programa", "Sonido"],
    },
  });
});
it("si no puede leer los equipos, publica igual sin esa línea", async () => {
  noClashes();
  tables({
    meeting_teams: { data: null, error: { message: "boom" } },
    meeting_required_positions: { data: [], error: null },
  });
  const r = (await loadPublishCheck(id)).preview;
  expect(r).toMatchObject({ ok: true });
  expect(
    (r as { preview: { teamsWithoutPositions?: string[] } }).preview
      .teamsWithoutPositions,
  ).toBeUndefined();
});
