import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CreateButtons } from "@/components/editor/creation-check";
import { stampAttempt } from "@/lib/new-meeting";
vi.mock("@/app/(interno)/cronograma/nueva/preview-actions", () => ({
  creationPreview: vi.fn(),
  meetingsOnDay: vi.fn(),
}));

import { previewRows } from "@/lib/creation-preview";

const teams = [
  { id: "a", name: "Música" },
  { id: "b", name: "Multimedia" },
];
const base = {
  activities: 6,
  minutes: 80,
  posts: 8,
  teamIds: ["a", "b"],
  people: 6,
  cannot: 2,
};

describe("«Se va a crear»", () => {
  it("says activities, minutes, teams, posts and people", () => {
    expect(previewRows(base, teams)).toEqual([
      ["6 actividades", "80 minutos"],
      ["2 equipos · 8 puestos", "Música y Multimedia"],
      [
        "6 personas, por confirmar",
        "2 no pueden ese día: sus puestos quedan libres",
      ],
    ]);
  });

  it("says when nothing comes along", () => {
    expect(
      previewRows(
        {
          activities: 0,
          minutes: 0,
          posts: 0,
          teamIds: [],
          people: 0,
          cannot: 0,
        },
        teams,
      ),
    ).toEqual([
      ["Sin actividades", "Se arman después"],
      ["Sin equipos ni puestos", "Se suman después"],
      ["Sin personas", "Se asignan después"],
    ]);
  });
});

describe("«Ya hay una ese día»", () => {
  const draw = (there: Parameters<typeof CreateButtons>[0]["there"]) =>
    renderToStaticMarkup(
      h(CreateButtons, {
        there,
        date: "2026-12-20",
        pending: false,
        label: "Crear borrador",
      }),
    );

  it("replaces «Crear borrador» with the question", () => {
    const html = draw([
      { id: "m", title: "Culto", startTime: "10:00", status: "draft" },
    ]);
    expect(html).toContain("Ya hay una ese día");
    expect(html).toContain('href="/cronograma/m"');
    expect(html).toContain("Crear otra");
    expect(html).not.toContain("Crear borrador");
  });

  it("counts them when there are several", () => {
    const one = {
      id: "m",
      title: "Culto",
      startTime: "10:00",
      status: "draft",
    };
    expect(draw([one, { ...one, id: "n" }])).toContain("Ya hay 2 ese día");
  });

  it("keeps «Crear borrador» on a free day", () => {
    expect(draw([])).toContain("Crear borrador");
  });

  it("answering it keeps the same attempt", () => {
    const form = new FormData();
    form.set("date", "2026-12-20");
    const first = stampAttempt(null, form, () => "one");
    form.set("sameDayOk", "yes");
    expect(stampAttempt(first, form, () => "two").id).toBe("one");
  });
});
