import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { ActivityDesk } from "@/components/agenda/activity-desk";
import type { AgendaBlock } from "@/lib/agenda/model";

const m = vi.hoisted(() => ({ asked: [] as (string | null)[] }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/use-desk-read", () => ({
  useDeskRead: (path: string | null) => {
    m.asked.push(path);
    return path ? "failed" : null;
  },
}));

const blocks: AgendaBlock[] = [
  {
    id: "a",
    name: "Alabanza",
    start: "10:00",
    end: "10:25",
    durationSeconds: 1500,
    people: [{ id: "1", name: "Carla Ficticia", role: "Dirección musical" }],
    teams: [],
    sections: [],
  },
];
const draw = (draft: boolean, shown = blocks) =>
  renderToStaticMarkup(
    createElement(ActivityDesk, {
      blocks: shown,
      hideEmpty: false,
      whole: false,
      meetingId: "reunion",
      draft,
    } as ComponentProps<typeof ActivityDesk>),
  );
beforeEach(() => {
  m.asked = [];
});

it("a published meeting asks for the answers and says when they fail", () => {
  expect(draw(false)).toContain("No se pudieron leer las respuestas.");
  expect(m.asked).toEqual(["/api/reuniones/reunion/actividades"]);
});

// Its reader cannot open the meeting itself: asking would always look broken.
it("a draft read only as a programme asks for nothing and claims no failure", () => {
  const html = draw(true);
  expect(html).toContain("Carla Ficticia");
  expect(html).not.toContain("No se pudieron leer");
  expect(m.asked).toEqual([null]);
});

it("an activity with nothing yet says so instead of an empty panel", () => {
  const empty = "Todavía sin responsable ni contenido.";
  expect(draw(true, [{ ...blocks[0], people: [] }])).toContain(empty);
  expect(draw(true)).not.toContain(empty);
});
