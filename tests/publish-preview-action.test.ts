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
it("devuelve destinatarios y pendientes", async () => {
  m.rpc.mockResolvedValue({
    data: {
      recipients: 3,
      positions: { unassigned: 1, pending: 2, criticalUnassigned: 0 },
    },
    error: null,
  });
  expect(await loadPublishPreview(id)).toEqual({
    ok: true,
    preview: {
      recipients: 3,
      positions: { unassigned: 1, pending: 2, criticalUnassigned: 0 },
    },
  });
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
  m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  expect(await loadPublishPreview(id)).toEqual({
    ok: false,
    message: "forbidden",
  });
  expect(await loadPublishPreview("x")).toMatchObject({ ok: false });
});
