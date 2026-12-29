import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// El editor de la reunión no espera una lectura para empezar la siguiente
// cuando no dependen entre sí (medido 16/12/2026: 27 pasos encadenados).
const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  requireAccess: m.access,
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
vi.mock("@/lib/editor/server", async (original) => ({
  ...(await original<typeof import("@/lib/editor/server")>()),
  loadSnapshot: vi.fn(async () => ({
    meetingId: "m",
    metadata: { date: "2026-11-22" },
  })),
  loadCatalog: vi.fn(async () => ({ blockTypes: [], messages: [] })),
}));
vi.mock("@/lib/editor/last-minutes", () => ({
  loadLastSeconds: async () => new Map(),
}));
import { EditorContent } from "../src/app/(interno)/cronograma/[id]/editor-content";

const id = "11111111-1111-4111-8111-111111111111";

function session(gate: Promise<void>) {
  const rpc = vi.fn(async (name: string) => {
    if (name === "parallel_programs")
      return { data: null, error: { message: "Forbidden" } };
    return { data: true, error: null };
  });
  const query = {
    select: () => query,
    eq: () => query,
    // Los días no disponibles quedan trabados hasta que se pide la alabanza.
    gte: async () => {
      await gate;
      return { data: [], error: null };
    },
    maybeSingle: async () => ({ data: null, error: null }),
  };
  m.access.mockResolvedValue({
    state: "approved",
    user: { id: "user-1" },
    orgId: "org",
    client: { rpc, from: () => query },
  });
  return rpc;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("las lecturas independientes salen juntas y los puestos se piden una vez", async () => {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => (open = resolve));
  const rpc = session(gate);
  rpc.mockImplementation(async (name: string) => {
    if (name === "get_worship_view") open();
    if (name === "parallel_programs")
      return { data: null, error: { message: "Forbidden" } };
    return { data: true, error: null };
  });
  const html = renderToStaticMarkup(await EditorContent({ id, query: {} }));
  expect(typeof html).toBe("string");
  const staffingCalls = rpc.mock.calls.filter(
    ([name]) => name === "get_meeting_staffing",
  );
  expect(staffingCalls).toHaveLength(1);
});
