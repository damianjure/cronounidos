import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/feedback-form", async () => {
  const React = await import("react");
  return {
    FeedbackForm: ({ requestId }: { requestId: string }) =>
      React.createElement("p", { "data-form": requestId }, "formulario"),
  };
});
import { createElement, Fragment } from "react";
import {
  FeedbackCard,
  FeedbackHistory,
} from "../src/components/bandeja/feedback";

const uuid = (n: number) =>
  `70000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const open = {
  id: uuid(1),
  meetingId: uuid(91),
  title: "Reunión 1",
  dueAt: "2026-11-01T10:00:00Z",
  submittedAt: null,
};
const render = async () => {
  const access = await m.access();
  const { prelude } = await prerender(
    createElement(
      Fragment,
      null,
      createElement(FeedbackCard, {
        client: access.client,
        request: { id: open.id, title: open.title, dueAt: open.dueAt },
      }),
      createElement(FeedbackHistory, {
        client: access.client,
        orgId: "org",
        sent: [],
        anchor: true,
      }),
    ),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const fail = { data: null, error: { message: "boom" } };
let options: unknown;
let mentioned: unknown;
beforeEach(() => {
  vi.resetAllMocks();
  options = { data: [], error: null };
  mentioned = { data: [], error: null };
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "my_feedback_requests") return { data: [open], error: null };
    if (name === "feedback_request_mention_options") return options;
    if (name === "my_mentioned_feedback") return mentioned;
    if (name === "has_permission") return { data: false, error: null };
    return { data: [], error: null };
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: { rpc: m.rpc },
  });
});

// F17 (auditoría UX 14/12): un error de lectura no se confunde con «nada».
it("says the mention teams failed next to the form, with a retry, and keeps the form", async () => {
  options = fail;
  const html = await render();
  const card = html.slice(html.indexOf('aria-label="Feedback de Reunión 1"'));
  expect(card).toContain("No pudimos cargar los equipos para avisar.");
  expect(card).toContain("Reintentar");
  expect(card).toContain('data-form="' + uuid(1) + '"');
});

it("says «Te mencionaron» failed instead of hiding it, with a retry", async () => {
  mentioned = fail;
  const html = await render();
  const block = html.slice(html.indexOf("Te mencionaron"));
  expect(html).toContain("Te mencionaron");
  expect(block).toContain("No pudimos cargar dónde te mencionaron.");
  expect(block).toContain("Reintentar");
});

it("keeps an empty «Te mencionaron» hidden and shows no error", async () => {
  const html = await render();
  expect(html).not.toContain("Te mencionaron");
  expect(html).not.toContain("No pudimos cargar");
  expect(html).not.toContain("Reintentar");
});
