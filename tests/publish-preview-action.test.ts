import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/editor/server", () => {
  const context = async () => ({ client: { rpc: m.rpc } });
  return { editorContext: context, meetingEditorContext: context };
});
import { loadPublishPreview } from "../src/app/(interno)/cronograma/actions";

const id = "11111111-1111-4111-8111-111111111111";
beforeEach(() => vi.resetAllMocks());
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
  expect(await loadPublishPreview(id)).toEqual({
    ok: true,
    preview: { ...summary, overlaps: 1 },
  });
});
it("sin permiso para ver solapamientos no los inventa", async () => {
  answers({ data: null, error: { code: "42501", message: "Forbidden" } });
  expect(await loadPublishPreview(id)).toEqual({ ok: true, preview: summary });
});
it("si no puede leer los solapamientos pide reintentar", async () => {
  answers({ data: null, error: { message: "boom" } });
  expect(await loadPublishPreview(id)).toMatchObject({ ok: false });
});
it("una lectura fallida pide reintentar y no inventa ceros", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
  const r = await loadPublishPreview(id);
  expect(r).toMatchObject({ ok: false });
  expect((r as { message: string }).message).toContain("Reintentá");
  m.rpc.mockResolvedValue({ data: { recipients: "x" }, error: null });
  expect(await loadPublishPreview(id)).toMatchObject({ ok: false });
});
it("sin permiso de planificar no se bloquea: avisa con «forbidden»", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  expect(await loadPublishPreview(id)).toEqual({
    ok: false,
    message: "forbidden",
  });
  expect(await loadPublishPreview("x")).toMatchObject({ ok: false });
});
