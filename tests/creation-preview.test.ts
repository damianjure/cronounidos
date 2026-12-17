import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SameDayNotice } from "@/components/editor/creation-check";
import { stampAttempt } from "@/lib/new-meeting";
vi.mock("@/app/(interno)/cronograma/nueva/preview-actions", () => ({
  creationPreview: vi.fn(),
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

describe("«Ese día ya está…»", () => {
  const one = {
    id: "m",
    title: "Culto",
    startTime: "10:00",
    status: "published",
  };
  const draw = (
    there: Parameters<typeof SameDayNotice>[0]["there"],
    nextFree: string | null = null,
  ) =>
    renderToStaticMarkup(
      h(SameDayNotice, { there, nextFree, onMove: () => undefined }),
    );

  it("says it once, naming the meeting, with a way to open it", () => {
    const html = draw([one]);
    expect(html).toContain("Ese día ya está");
    expect(html).toContain("«Culto»");
    expect(html).toContain("10:00, publicada");
    expect(html).toContain('href="/cronograma/m"');
    expect(html).toContain("Abrir esa reunión");
    expect(html.match(/Abrir esa reunión/g)).toHaveLength(1);
    expect(html).not.toContain("Crear otra");
  });

  it("offers the next free date when the copy can move there", () => {
    const html = draw([one], "2027-01-03");
    expect(html).toContain("Pasar al 03/01");
    expect(draw([one])).not.toContain("Pasar al");
  });

  it("names each meeting when there are several", () => {
    const html = draw([one, { ...one, id: "n", title: "Ensayo" }]);
    expect(html).toContain("«Culto»");
    expect(html).toContain("«Ensayo»");
  });

  it("shows nothing on a free day", () => {
    expect(draw([])).toBe("");
  });

  it("answering it keeps the same attempt", () => {
    const form = new FormData();
    form.set("date", "2026-12-20");
    const first = stampAttempt(null, form, () => "one");
    form.set("sameDayOk", "yes");
    expect(stampAttempt(first, form, () => "two").id).toBe("one");
  });
});
