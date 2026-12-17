import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  requireAccess: m.access,
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
vi.mock("@/components/meeting/programa-team-content", () => ({
  ProgramaTeamContent: () => null,
  loadTeamContentRows: async () => [],
}));
vi.mock("@/app/(interno)/cronograma/[id]/actions", () => ({
  addParallelProgram: vi.fn(),
}));
vi.mock("@/components/editor/meeting-editor", () => ({
  MeetingEditor: () => null,
}));
import { loadSnapshot, MeetingNotFoundError } from "../src/lib/editor/server";
import { EditorContent as Editor } from "../src/app/(interno)/cronograma/[id]/editor-content";

const id = "11111111-1111-4111-8111-111111111111";
function session(snapshot: { data: unknown; error: unknown }) {
  const query: Record<string, unknown> = {};
  for (const k of ["select", "eq", "gte", "order"]) query[k] = () => query;
  query.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: [], error: null }).then(ok);
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: async (name: string) =>
        name === "get_editor_snapshot"
          ? snapshot
          : name === "get_meeting_review" || name === "parallel_programs"
            ? { data: null, error: { code: "42501", message: "Forbidden" } }
            : { data: true, error: null },
      from: () => query,
    },
  });
}
beforeEach(() => vi.resetAllMocks());

it("R-1: a meeting that does not exist (or is not ours) reads as «not found»", async () => {
  session({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  await expect(loadSnapshot(id)).rejects.toBeInstanceOf(MeetingNotFoundError);
});

it("R-1: any other failure keeps its own generic error", async () => {
  session({ data: null, error: { message: "boom", code: "XX000" } });
  const failure = await loadSnapshot(id).catch((e: unknown) => e);
  expect(failure).toBeInstanceOf(Error);
  expect(failure).not.toBeInstanceOf(MeetingNotFoundError);
  expect((failure as Error).message).toMatch(/No se pudo cargar el borrador/);
});

it("R-1: the editor page answers the shared «No encontramos esta reunión»", async () => {
  session({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  await expect(
    Editor({
      id,
      query: {},
    }),
  ).rejects.toThrow("NOT_FOUND");
});
