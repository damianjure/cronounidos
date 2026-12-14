import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  pastors: vi.fn(),
  mine: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/app/(interno)/pedidos/actions", () => ({
  sendRequest: vi.fn(),
  answerRequest: vi.fn(),
}));
vi.mock("@/components/feedback-form", () => ({ FeedbackForm: () => null }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import Requests from "../src/app/(interno)/pedidos/page";
import { FeedbackView } from "../src/components/respuestas/feedback-view";

const Feedback = async ({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) => FeedbackView({ access: await m.access(), query: await searchParams });

const uuid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const html = async (
  el: Promise<React.ReactElement | null> | React.ReactElement | null,
) => {
  const { prelude } = await prerender((await el) as React.ReactElement);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const request = (n: number, state: "pending" | "answered") => ({
  id: uuid(n),
  meetingId: uuid(90),
  meetingTitle: "Encuentro A",
  date: "2099-11-01",
  body: `Pedido ${state} ${n}`,
  state,
  answer: null,
  sender: "Producción",
  to: "Música",
  answeredBy: null,
  canAnswer: false,
});
const chain = () => {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "gte", "neq", "not", "order", "eq", "is"])
    c[k] = () => c;
  c.limit = () => Promise.resolve({ data: [], error: null });
  c.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: [], error: null }).then(ok);
  return c;
};
const mount = (rows: unknown[], feedback: unknown[] = []) => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      rpc: async (name: string) => {
        if (name === "list_requests") return { data: rows, error: null };
        if (name === "pastor_recipients") return { data: [], error: null };
        if (name === "my_feedback_requests")
          return { data: feedback, error: null };
        if (
          name === "my_mentioned_feedback" ||
          name === "feedback_request_mention_options"
        )
          return { data: [], error: null };
        return { data: false, error: null };
      },
      from: () => chain(),
    },
  });
};
beforeEach(() => vi.resetAllMocks());

it("Pedidos opens where there is something pending; «Resueltos» holds the answered ones; «Nuevo pedido» is a sheet after the list", async () => {
  mount([request(1, "answered"), request(2, "pending")]);
  const out = await html(Requests({ searchParams: Promise.resolve({}) }));
  expect(out).toContain("Pedido pending 2");
  expect(out).not.toContain("Pedido answered 1");
  // «+ Pedido» sits by the heading and the form is a closed dialog after the list.
  expect(out).toContain("+ Pedido");
  expect(out.indexOf("<dialog")).toBeGreaterThan(
    out.indexOf("Pedido pending 2"),
  );
  expect(out).toMatch(/<dialog[^>]*id="sheet-nuevo-pedido"(?![^>]*\bopen\b)/);
  const done = await html(
    Requests({ searchParams: Promise.resolve({ ver: "resueltos" }) }),
  );
  expect(done).toContain("Pedido answered 1");
  expect(done).not.toContain("Pedido pending 2");
});

it("Pedidos with an empty inbox says so and keeps «+ Pedido» at hand", async () => {
  mount([]);
  const out = await html(Requests({ searchParams: Promise.resolve({}) }));
  expect(out).toContain("Nada por ahora");
  expect(out).toContain("+ Pedido");
});

it("Mi feedback lists what is still unanswered first", async () => {
  const f = (n: number, submittedAt: string | null) => ({
    id: uuid(n),
    meetingId: uuid(90),
    title: `Reunión ${n}`,
    dueAt: "2099-11-01T13:40:00Z",
    submittedAt,
  });
  mount([], [f(1, "2099-11-01T14:00:00Z"), f(2, null)]);
  const out = await html(Feedback({ searchParams: Promise.resolve({}) }));
  expect(out.indexOf("Reunión 2")).toBeGreaterThan(-1);
  expect(out.indexOf("Reunión 1")).toBeGreaterThan(out.indexOf("Reunión 2"));
});
