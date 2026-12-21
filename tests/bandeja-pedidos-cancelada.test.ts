import { beforeEach, describe, expect, it, vi } from "vitest";

// A request of a cancelled meeting is not asked of anyone any more, and the
// Bandeja reads what Inicio already started instead of asking twice.
const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  nav: vi.fn(),
  confirmar: vi.fn(),
  invitaciones: vi.fn(),
  cancelled: { data: [] as unknown[], error: null as unknown },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.nav }));
vi.mock("@/lib/respuestas", async (original) => ({
  ...(await original<typeof import("@/lib/respuestas")>()),
  loadConfirmar: m.confirmar,
}));
vi.mock("@/lib/my-invitations", () => ({ loadInvitations: m.invitaciones }));
import { bandejaList } from "@/lib/bandeja";
import { loadBandeja } from "@/lib/bandeja-load";

const id = (n: number) =>
  `61000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const request = (n: number, meetingId: string) => ({
  id: id(n),
  meetingId,
  meetingTitle: "Culto",
  date: "2099-03-03",
  body: "¿Cuántos micrófonos?",
  state: "pending",
  answer: null,
  sender: null,
  to: "Sonido",
  answeredBy: null,
  canAnswer: true,
});
const client = {
  rpc: m.rpc,
  from: (table: string) => {
    const q: Record<string, unknown> = {};
    for (const k of [
      "select",
      "eq",
      "is",
      "not",
      "gte",
      "in",
      "order",
      "limit",
    ])
      q[k] = () => q;
    q.then = (done: (v: unknown) => unknown) =>
      done(table === "meetings" ? m.cancelled : { data: [], error: null });
    return q;
  },
} as never;
const reader = { client, orgId: "org", userId: "u" };
const LIVE = id(1);
const CANCELLED = id(2);
const rows = [request(10, LIVE), request(11, CANCELLED)];
const listed = (data: unknown) => {
  m.rpc.mockImplementation(async (name: string) => ({
    data: name === "list_requests" ? data : [],
    error: null,
  }));
};

beforeEach(() => {
  vi.resetAllMocks();
  m.cancelled = { data: [], error: null };
  m.nav.mockResolvedValue({
    admin: false,
    special: null,
    programLevel: null,
    areas: [],
  });
  m.confirmar.mockResolvedValue({
    ownPersonId: id(3),
    meetings: [],
    proposals: [],
    failed: false,
    proposalsFailed: false,
  });
  m.invitaciones.mockResolvedValue({
    proposals: [],
    offers: [],
    rehearsals: [],
    accepted: 0,
    count: 0,
    failed: false,
  });
  listed(rows);
});

describe("requests of a cancelled meeting", () => {
  it("leave «Responder» and the count; a live meeting's request stays", async () => {
    m.cancelled = { data: [{ id: CANCELLED }], error: null };
    const load = await loadBandeja(reader);
    expect(load.failed).toEqual([]);
    expect(load.requests.map((r) => r.id)).toEqual([id(10)]);
    expect(bandejaList(load)).toHaveLength(1);
  });

  it("a finished meeting is not read as cancelled: its request stays", async () => {
    const load = await loadBandeja(reader);
    expect(load.requests.map((r) => r.id)).toEqual([id(10), id(11)]);
  });

  it("a failed status read keeps the requests and names «pedidos»", async () => {
    m.cancelled = { data: [], error: { message: "down" } };
    const load = await loadBandeja(reader);
    expect(load.failed).toEqual(["pedidos"]);
    expect(load.requests).toHaveLength(2);
  });
});

describe("reads the caller already started", () => {
  it("are used as they are: not asked again, same failure semantics", async () => {
    const load = await loadBandeja({
      ...reader,
      shared: {
        navContext: Promise.resolve({
          admin: false,
          special: null,
          programLevel: null,
          areas: [],
        }),
        invitations: m.invitaciones(),
        availability: Promise.resolve({ data: [], error: null }),
        asks: Promise.resolve([]),
        requests: Promise.resolve({ data: rows, error: null }),
      },
    });
    expect(m.nav).not.toHaveBeenCalled();
    expect(m.invitaciones).toHaveBeenCalledTimes(1);
    expect(m.rpc.mock.calls.map((c) => c[0])).not.toContain("list_requests");
    expect(m.rpc.mock.calls.map((c) => c[0])).not.toContain("list_my_asks");
    expect(load.requests).toHaveLength(2);
  });

  it("a shared roles read that fails is «permisos», first, and nothing else breaks", async () => {
    const load = await loadBandeja({
      ...reader,
      shared: { navContext: Promise.reject(new Error("down")) },
    });
    expect(load.failed[0]).toBe("permisos");
  });
});
