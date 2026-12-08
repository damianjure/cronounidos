import { readFileSync } from "node:fs";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/avisos/actions", () => ({
  decideSwapFromNotice: vi.fn(),
  markAllNoticesRead: vi.fn(),
  requestSwapFromNotice: vi.fn(),
  respondFromNotice: vi.fn(),
}));
vi.mock("@/components/ui/use-back-dismiss", () => ({
  useBackDismiss: () => ({ retire: async () => undefined }),
}));

const { NoticeInbox } = await import("@/components/notice-inbox");

// Old issue 4 (option A, 08/12/2026): only the request for the nearest
// meeting keeps «Confirmar» primary and goes first; the others are outlined.
// The card links are text buttons in one row, not underlined links.
const id = (i: number) =>
  `40000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const request = (i: number, date: string, time = "10:00") => ({
  notice: {
    id: id(i),
    kind: "assigned" as const,
    assignment_id: id(100 + i),
    meeting_id: id(200 + i),
    payload_json: { title: `Reunión ${i}`, date, time },
    created_at: `2026-12-0${i}T12:00:00Z`,
    read_at: null,
  },
  current: "pending" as const,
  newest: true,
  lane: "decide" as const,
});

const render = async (items: ReturnType<typeof request>[]) => {
  const { prelude } = await prerender(
    createElement(NoticeInbox, {
      items,
      filter: "todos",
      unread: items.length,
      userId: id(99),
      candidates: new Map(),
      pending: new Map(),
    } as never),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

const confirmClasses = (html: string) =>
  [
    ...html.matchAll(/<button[^>]*class="([^"]*)"[^>]*>(?:<[^>]+>)*Confirmar/g),
  ].map((m) => m[1]);

describe("Avisos: one primary «Confirmar»", () => {
  it("only the nearest meeting's request is primary, and it goes first", async () => {
    // Newest notice first, as the page loads them; the meeting of 3 is later.
    const html = await render([
      request(3, "2026-12-20"),
      request(2, "2026-12-13", "18:00"),
      request(1, "2026-12-13", "10:00"),
    ]);
    const classes = confirmClasses(html);
    expect(classes).toHaveLength(3);
    expect(classes[0]).toContain("button-primary");
    expect(classes.slice(1).every((c) => c.includes("button-outline"))).toBe(
      true,
    );
    const order = ["Reunión 1", "Reunión 2", "Reunión 3"].map((t) =>
      html.indexOf(t),
    );
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("a single request keeps its primary «Confirmar»", async () => {
    const classes = confirmClasses(await render([request(1, "2026-12-13")]));
    expect(classes).toEqual([expect.stringContaining("button-primary")]);
  });
});

describe("Avisos: card links as text buttons", () => {
  it("«Ver reunión» sits in a row of text buttons", async () => {
    const html = await render([request(1, "2026-12-13")]);
    expect(html).toMatch(
      /<div class="notice-links">[\s\S]*class="button-text touch-link"[^>]*>Ver reunión/,
    );
  });

  it("the row's links are not underlined", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(
      /\.notice-links \.touch-link\s*\{[^}]*text-decoration:\s*none/,
    );
    expect(css).toMatch(/\.notice-links\s*\{[^}]*flex-wrap:\s*wrap/);
  });
});
