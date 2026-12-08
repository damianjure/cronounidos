// Programa (07/12/2026, owner): «Si hay algo que la persona debe ver pone un
// símbolo de atención» — «Solo si entra y no rompe todo». Only signals the
// page already loads get the mark: unread team notes and pending tasks.
import { describe, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

vi.mock("@/components/use-mobile-layout", () => ({
  useMobileLayout: () => true,
}));
vi.mock("../src/app/(interno)/cronograma/[id]/ver/actions", () => ({
  claimTask: vi.fn(),
  releaseTask: vi.fn(),
  finishTask: vi.fn(),
}));
import { ScopedAgenda } from "../src/components/agenda/scoped-agenda";
import { MeetingNotes } from "../src/components/meeting/meeting-notes";

const text = async (el: ReturnType<typeof createElement>) => {
  const { prelude } = await prerender(el);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const task = (done: boolean) => ({
  id: "t1",
  title: "Revisar micrófonos",
  required: true,
  done,
  responsibleName: null,
  mine: true,
  claimable: false,
});
const summary = (html: string) =>
  html.match(/<summary>(.*?)<\/summary>/)?.[1] ?? "";

describe("attention mark on the person's tasks", () => {
  it("pending tasks carry the mark next to «Tus tareas»", async () => {
    const out = await text(
      createElement(ScopedAgenda, {
        blocks: [],
        personalized: true,
        tasks: { failed: false, team: [task(false)], mine: [task(false)] },
      }),
    );
    expect(summary(out)).toMatch(/class="attention"/);
    expect(summary(out)).toContain("Tus tareas · 1 pendiente");
  });
  it("when everything is done there is no mark", async () => {
    const out = await text(
      createElement(ScopedAgenda, {
        blocks: [],
        personalized: true,
        tasks: { failed: false, team: [task(true)], mine: [task(true)] },
      }),
    );
    expect(summary(out)).not.toContain("attention");
  });
});

const note = (id: string, unread: boolean) => ({
  id,
  author: "Martín",
  teams: ["Sonido"],
  body: "Coordinar el audio del stream.",
  unread,
});

describe("attention mark on unread team notes", () => {
  it("an unread note says «Sin leer» with the mark and opens to be read", () => {
    const out = renderToStaticMarkup(
      createElement(MeetingNotes, { notes: [note("n1", true)] }),
    );
    expect(out).toContain("Sin leer");
    expect(out).toMatch(/data-tone="warn"/);
    expect(out).toContain('href="/notas/n1"');
    expect(out).toContain("Abrir nota");
  });
  it("a read note has neither the mark nor the link", () => {
    const out = renderToStaticMarkup(
      createElement(MeetingNotes, { notes: [note("n2", false)] }),
    );
    expect(out).not.toContain("Sin leer");
    expect(out).not.toContain("/notas/n2");
    expect(out).toContain("Nota de Martín para Sonido");
  });
  it("without notes nothing is drawn", () => {
    expect(
      renderToStaticMarkup(createElement(MeetingNotes, { notes: [] })),
    ).toBe("");
  });
});
