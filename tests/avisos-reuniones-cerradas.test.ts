import { prerender } from "react-dom/static";
import { beforeEach, expect, it, vi } from "vitest";

const id = (i: number) =>
  `40000000-0000-4000-8000-${String(i).padStart(12, "0")}`;

const db: Record<string, { data: unknown; error: unknown }> = {};
const query = (table: string) => {
  const chain: Record<string, unknown> = {};
  for (const step of ["select", "order", "limit", "in", "eq"])
    chain[step] = () => chain;
  chain.then = (done: (value: unknown) => unknown) =>
    Promise.resolve(db[table] ?? { data: [], error: null }).then(done);
  return chain;
};

const rpc = vi.hoisted(() =>
  vi.fn(async (_name: string) => ({ data: [], error: null })),
);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    user: { id: id(99) },
    client: {
      from: query,
      rpc,
    },
  }),
}));
vi.mock("@/app/(interno)/avisos/actions", () => ({
  decideSwapFromNotice: vi.fn(),
  markAllNoticesRead: vi.fn(),
  requestSwapFromNotice: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/ui/use-back-dismiss", () => ({
  useBackDismiss: () => ({ retire: async () => undefined }),
}));

const { default: Notices } = await import("@/app/(interno)/avisos/page");

const notice = (date: string, kind: string) => ({
  id: id(1),
  kind,
  assignment_id: id(101),
  meeting_id: id(201),
  payload_json: { title: "Reunión", date, time: "10:00" },
  created_at: "2026-12-01T12:00:00Z",
  read_at: null,
});

const render = async (
  meeting: { date: string; status: string } | null,
  kind = "assigned",
) => {
  db.assignment_notifications = {
    data: [notice(meeting?.date ?? "2099-01-04", kind)],
    error: null,
  };
  db.assignments = {
    data: [
      {
        id: id(101),
        status: "pending",
        position_id: null,
        replaced_by_id: null,
      },
    ],
    error: null,
  };
  db.meetings = meeting
    ? { data: [{ id: id(201), ...meeting }], error: null }
    : { data: null, error: { message: "boom" } };
  const { prelude } = await prerender(
    (await Notices({
      searchParams: Promise.resolve({ ver: "todos" }),
    })) as never,
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

beforeEach(() => {
  for (const key of Object.keys(db)) delete db[key];
  rpc.mockClear();
});

it("asks for a decision on an open meeting", async () => {
  const html = await render({ date: "2099-01-04", status: "published" });
  expect(html).toContain("Necesitan tu decisión");
  expect(html).toContain(">Responder</a>");
});

it.each([
  ["past", { date: "2020-01-05", status: "published" }],
  ["finished", { date: "2099-01-04", status: "finished" }],
])("a %s meeting only informs", async (_, meeting) => {
  const html = await render(meeting);
  expect(html).not.toContain("Necesitan tu decisión");
  expect(html).not.toContain(">Responder</a>");
  expect(html).not.toContain("Cambiar respuesta");
  expect(html).toContain("Reunión pasada");
});

it("says so when the meetings cannot be read", async () => {
  const html = await render(null);
  expect(html).toContain("No pudimos comprobar el estado de las reuniones.");
  expect(html).toContain("Reintentar");
});

it("a swap request on a cancelled meeting no longer asks for a decision", async () => {
  const meeting = { date: "2099-01-04", status: "cancelled" };
  db.swap_requests = {
    data: [{ assignment_id: id(101), requested_by: id(5) }],
    error: null,
  };
  const html = await render(meeting, "planner_swap_request");
  expect(html).not.toContain("Necesitan tu decisión");
});

it("does not read swap candidates while the member's proposal is off", async () => {
  db.assignment_notifications = {
    data: [notice("2099-01-04", "assigned")],
    error: null,
  };
  // A meeting position nobody took over: the kind a member could swap.
  db.assignments = {
    data: [
      {
        id: id(101),
        status: "pending",
        position_id: id(301),
        replaced_by_id: null,
      },
    ],
    error: null,
  };
  db.meetings = {
    data: [{ id: id(201), date: "2099-01-04", status: "published" }],
    error: null,
  };
  const { prelude } = await prerender(
    (await Notices({
      searchParams: Promise.resolve({ ver: "todos" }),
    })) as never,
  );
  const html = await new Response(prelude).text();
  expect(html).toContain("Responder");
  expect(html).not.toContain("Proponer reemplazo");
  expect(rpc.mock.calls.map(([name]) => name)).not.toContain("swap_candidates");
});
