import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/feedback-form", async () => {
  const React = await import("react");
  return {
    FeedbackForm: ({
      requestId,
      teams,
    }: {
      requestId: string;
      teams: { name: string }[];
    }) =>
      React.createElement(
        "p",
        { "data-form": requestId },
        teams.map((t) => t.name).join("|") || "sin-equipos",
      ),
  };
});
import { createElement, Fragment } from "react";
import {
  FeedbackCard,
  FeedbackHistory,
} from "../src/components/bandeja/feedback";

// The «Responder» list draws one card per open request and the folded history.
const Feedback = async () => {
  const access = await m.access();
  const read = await access.client.rpc("my_feedback_requests", {
    p_org: "org",
  });
  const all = read.data as ReturnType<typeof req>[];
  return createElement(
    Fragment,
    null,
    ...all
      .filter((r) => r.submittedAt === null)
      .map((r) =>
        createElement(FeedbackCard, {
          key: r.id,
          client: access.client,
          request: { id: r.id, title: r.title, dueAt: r.dueAt },
        }),
      ),
    createElement(FeedbackHistory, {
      client: access.client,
      orgId: "org",
      sent: all
        .filter((r) => r.submittedAt !== null)
        .map((r) => ({
          id: r.id,
          title: r.title,
          category: null,
          comment: null,
        })),
      anchor: true,
    }),
  );
};

const uuid = (n: number) =>
  `70000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const req = (n: number, submitted = false) => ({
  id: uuid(n),
  meetingId: uuid(90 + n),
  title: `Reunión ${n}`,
  dueAt: "2026-11-01T10:00:00Z",
  submittedAt: submitted ? "2026-11-02T10:00:00Z" : null,
});
const render = async () => {
  const { prelude } = await prerender(await Feedback());
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockImplementation(
    async (name: string, args: { p_request?: string }) => {
      if (name === "my_feedback_requests")
        return { data: [req(1), req(2), req(3, true)], error: null };
      if (name === "feedback_request_mention_options")
        return {
          data:
            args.p_request === uuid(1)
              ? [{ id: uuid(500), name: "Sonido" }]
              : [
                  { id: uuid(501), name: "Alabanza" },
                  { id: uuid(502), name: "Media" },
                ],
          error: null,
        };
      if (name === "feedback_mention_options")
        return {
          data: [{ id: uuid(503), name: "Todos los equipos" }],
          error: null,
        };
      if (name === "has_permission") return { data: false, error: null };
      return { data: [], error: null };
    },
  );
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: { rpc: m.rpc },
  });
});

it("R-20: each open request offers only the teams that worked in its meeting", async () => {
  const html = await render();
  expect(html).toContain(`data-form="${uuid(1)}">Sonido<`);
  expect(html).toContain(`data-form="${uuid(2)}">Alabanza|Media<`);
  expect(html).not.toContain("Todos los equipos");
  // Answered requests get no form, so no lookup is made for them.
  const asked = m.rpc.mock.calls
    .filter((c) => c[0] === "feedback_request_mention_options")
    .map((c) => c[1].p_request);
  expect(asked).toEqual([uuid(1), uuid(2)]);
});

it("R-20: if the per-request read fails, the form still opens without mentions", async () => {
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string, args: never) =>
    name === "feedback_request_mention_options"
      ? { data: null, error: { message: "boom" } }
      : base(name, args),
  );
  const html = await render();
  expect(html).toContain(`data-form="${uuid(1)}">sin-equipos<`);
});
