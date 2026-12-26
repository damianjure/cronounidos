import { beforeEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn(), from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/log", () => ({ logEvent: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
  redirect: vi.fn(),
}));
vi.mock("@/app/(interno)/notas/actions", () => ({
  changeNoteState: vi.fn(),
  deleteNote: vi.fn(),
  replyNote: vi.fn(),
}));
vi.mock("@/app/(interno)/pedidos/actions", () => ({
  answerRequest: vi.fn(),
  sendRequest: vi.fn(),
}));
vi.mock("@/components/retry-notice", () => ({ RetryNotice: () => null }));
import NotePage from "@/app/(interno)/notas/[id]/page";
import { BandejaEnviado } from "@/components/bandeja/enviado";
import { readAppCss } from "./helpers/app-css";

const noteId = "10000000-0000-4000-8000-000000000001";
const meetingId = "20000000-0000-4000-8000-000000000001";
const reqId = "30000000-0000-4000-8000-000000000001";
// Records every update chain: table, patch and the filters applied.
function chain() {
  const calls: { patch: unknown; filters: unknown[][] }[] = [];
  const make = (patch: unknown) => {
    const entry = { patch, filters: [] as unknown[][] };
    calls.push(entry);
    const q: Record<string, unknown> = {};
    for (const f of ["eq", "in", "is", "or", "filter"])
      q[f] = (...a: unknown[]) => {
        entry.filters.push([f, ...a]);
        return q;
      };
    q.then = (ok: (v: unknown) => unknown) => ok({ error: null });
    return q;
  };
  return { calls, from: vi.fn((_table: string) => ({ update: make })) };
}
const row = (over: Record<string, unknown> = {}) => ({
  id: reqId,
  meetingId,
  meetingTitle: "Reunión",
  date: "2027-01-10",
  body: "Texto del pedido",
  state: "pending",
  answer: null,
  sender: "Ana",
  to: "Música",
  answeredBy: null,
  canAnswer: true,
  ...over,
});
beforeEach(() => vi.resetAllMocks());

it("S4: opening a note marks its notices as read", async () => {
  const c = chain();
  m.rpc.mockResolvedValue({
    data: {
      id: noteId,
      body: "Hola",
      createdAt: "2027-01-01",
      author: "Ana",
      mine: false,
      meetingId: null,
      meetingTitle: null,
      teams: ["Música"],
      mentions: [],
      archived: false,
      replies: [],
    },
    error: null,
  });
  m.access.mockResolvedValue({
    state: "approved",
    client: { rpc: m.rpc, from: c.from },
  });
  await NotePage({
    params: Promise.resolve({ id: noteId }),
    searchParams: Promise.resolve({}),
  });
  expect(c.from).toHaveBeenCalledWith("assignment_notifications");
  expect(c.calls).toHaveLength(1);
  expect(c.calls[0].patch).toMatchObject({ read_at: expect.any(String) });
  expect(JSON.stringify(c.calls[0].filters)).toContain(noteId);
});

// «Responder» marks the request_received notices of the requests it lists
// (tests/bandeja-responder-pagina.test.ts); «Enviado» marks the answers.
it("S4: opening Enviado marks the answer notices of the resolved requests it lists", async () => {
  const c = chain();
  m.rpc.mockImplementation(async (name: string) => ({
    data:
      name === "list_requests"
        ? [
            row({
              state: "answered",
              answer: "Sí",
              mine: true,
              canAnswer: false,
            }),
          ]
        : [],
    error: null,
  }));
  const sel = () => {
    const q: Record<string, unknown> = {};
    for (const f of ["select", "is", "gte", "not", "order", "eq"])
      q[f] = () => q;
    q.limit = async () => ({ data: [], error: null });
    q.then = (ok: (v: unknown) => unknown) => ok({ data: [], error: null });
    return q;
  };
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      rpc: m.rpc,
      from: (t: string) =>
        t === "assignment_notifications" ? c.from(t) : sel(),
    },
  });
  await BandejaEnviado({
    access: await m.access(),
    query: {},
  });
  expect(c.calls).toHaveLength(1);
  expect(c.calls[0].patch).toMatchObject({ read_at: expect.any(String) });
  const filters = JSON.stringify(c.calls[0].filters);
  expect(filters).toContain(meetingId);
  expect(filters).toContain("request_answered");
  expect(filters).not.toContain("request_received");
});

it("S4: answering a request marks its notice as read", () => {
  const src = readFileSync("src/app/(interno)/pedidos/actions.ts", "utf8");
  expect(src).toContain("markRequestNoticesRead");
});

it("S5: date and status share their own line, the text uses the full width", () => {
  const src = readFileSync("src/components/requests/request-item.tsx", "utf8");
  expect(src).toContain("request-item-meta");
  const css = readAppCss();
  expect(css).toMatch(/\.request-item-meta\s*\{[^}]*display:\s*flex/);
  expect(css).toMatch(
    /\.request-item-meta\s*\{[^}]*justify-content:\s*space-between/,
  );
});

it("S6: the feedback copy matches the form (team or responsible, no @ person)", () => {
  for (const f of [
    "src/components/feedback-form.tsx",
    "src/components/bandeja/feedback.tsx",
  ]) {
    const src = readFileSync(f, "utf8");
    expect(src).not.toMatch(/menciones? con @|Mencionar con @|si mencionás/);
  }
  const form = readFileSync("src/components/feedback-form.tsx", "utf8");
  expect(form).toContain("Avisar al equipo o a su responsable");
});
