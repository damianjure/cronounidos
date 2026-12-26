import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";

// No DOM in this suite: the one piece of state («the card was here when I
// arrived») is kept by hand, as React keeps it across the refresh that follows
// an answer.
const memory = vi.hoisted(() => ({ slot: null as null | { value: unknown } }));
vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  return {
    ...react,
    useState: (initial: unknown) => {
      memory.slot ??= {
        value:
          typeof initial === "function"
            ? (initial as () => unknown)()
            : initial,
      };
      return [memory.slot.value, () => {}];
    },
  };
});

const m = vi.hoisted(() => ({ rpc: vi.fn(), own: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({ state: "approved", client: { rpc: m.rpc } }),
}));
vi.mock("@/lib/own-answer", () => ({
  loadOwnRows: m.own,
  loadInlineAnswer: vi.fn(),
}));
vi.mock("@/lib/confirmation-actions", () => ({ respondAssignments: vi.fn() }));

import { AfterAnswer } from "@/components/confirmations/after-answer";
import { loadTeToca, TeTocaCard } from "@/components/meeting/te-toca";
import { AnsweredLine } from "@/components/inicio/answered-line";

const id = "11111111-1111-4111-8111-111111111111";
const row = (status: string, history: unknown[] = []) => ({
  id: "66666666-6666-4666-8666-666666666666",
  status,
  respondedAt: "2026-12-26T12:00:00+00:00",
  history,
});
const own = (...all: unknown[]) => ({ title: "Culto dominical", all });

beforeEach(() => {
  memory.slot = null;
  m.rpc.mockResolvedValue({ data: [], error: null });
});

const step = (card: ReactNode, line: ReactNode) =>
  renderToStaticMarkup(h("div", null, AfterAnswer({ card, line })));

it("answered from here: the card gives way to the line", () => {
  expect(step("card", null)).toBe("<div>card</div>");
  expect(step(null, "line")).toBe("<div>line</div>");
});
it("a later visit says nothing, as Inicio", () => {
  expect(step(null, "line")).toBe("<div></div>");
});

it("reads «No puedo» from the saved rows", async () => {
  m.own.mockResolvedValue(own(row("unavailable")));
  expect(await loadTeToca(id)).toEqual({
    kind: "declined",
    meeting: { id, title: "Culto dominical", status: "unavailable" },
  });
});
it("nothing for who has no turn, or still has one, or left the team", async () => {
  m.own.mockResolvedValue(null);
  expect(await loadTeToca(id)).toEqual({ kind: "none" });
  m.own.mockResolvedValue(own(row("unavailable"), row("confirmed")));
  expect(await loadTeToca(id)).toEqual({ kind: "none" });
  const left = {
    event: "removed_from_team",
    at: "2026-12-26T12:00:00+00:00",
    status: null,
    previousStatus: null,
  };
  m.own.mockResolvedValue(own(row("unavailable", [left])));
  expect(await loadTeToca(id)).toEqual({ kind: "none" });
});
it("the meeting passes the line without the title, keeping the hash link", () => {
  const element = TeTocaCard({
    read: {
      kind: "declined",
      meeting: { id, title: "Culto dominical", status: "unavailable" },
    },
  }) as unknown as { props: { card: ReactNode; line: ReactNode } };
  expect(element.props.card).toBeNull();
  const html = renderToStaticMarkup(h("div", null, element.props.line));
  expect(html).toContain(">Avisaste que no podés<");
  expect(html).not.toContain("Culto dominical");
  expect(html).toContain(`#respuesta-${id}`);
  expect(html).toContain("Cambiar respuesta");
});
it("Inicio's line keeps the meeting title", () => {
  const html = renderToStaticMarkup(
    h(AnsweredLine, {
      meeting: { id, title: "Culto dominical", status: "unavailable" },
    }),
  );
  expect(html).toContain("Avisaste que no podés · Culto dominical");
});
