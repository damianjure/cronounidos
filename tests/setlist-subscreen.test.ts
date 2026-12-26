import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SetlistHeader } from "@/components/music/setlist-header";
import { WorshipSummary } from "@/components/music/worship-summary";
import { noticeLink } from "@/lib/notifications/model";
import { readAppCss } from "./helpers/app-css";

// 09/12/2026 · «Repertorio» pasa a llamarse «Setlist» y la pantalla es una
// subpantalla de la reunión: «‹ {reunión}», h1 «Setlist» con el ⋮, una línea
// chica con fecha, hora y estado de lo compartido, y sin pestañas.
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/app/(interno)/repertorio/[id]/actions", () => ({
  saveWorshipNote: vi.fn(),
}));
vi.mock("@/app/(interno)/canciones/actions", () => ({
  saveSongLyrics: vi.fn(),
}));

const id = "60000000-0000-4000-8000-000000000900";
const nav = {
  title: "Celebración de jueves",
  date: "2026-12-10",
  time: "23:30",
  status: "scheduled",
  published: true,
  canPlan: true,
  canEdit: true,
  canShare: true,
  canStaff: true,
  teams: [],
};
const render = (element: ReturnType<typeof h>) =>
  renderToStaticMarkup(element).replaceAll("<!-- -->", "");

describe("cabecera de subpantalla del Setlist", () => {
  const html = render(
    h(SetlistHeader, { id, nav, status: "Todavía sin compartir" }),
  );

  it("vuelve a la reunión con su título", () => {
    expect(html).toContain(`href="/cronograma/${id}"`);
    expect(html).toMatch(/class="back-link"[^>]*>.*Celebración de jueves/);
  });
  it("lleva el h1 «Setlist» con el ⋮ al lado", () => {
    expect(html).toContain("<h1>Setlist</h1>");
    expect(html).toContain('aria-label="Más acciones"');
  });
  it("dice fecha, hora y estado en una línea chica", () => {
    expect(html).toMatch(/Jue 10\/12 · 23:30/);
    expect(html).toContain("Todavía sin compartir");
  });
  it("no trae las pestañas de la reunión ni «← Materiales»", () => {
    expect(html).not.toContain("section-tabs");
    expect(html).not.toContain("Programa</a>");
    expect(html).not.toContain("En vivo");
    expect(html).not.toContain("Materiales");
  });
});

describe("la pantalla usa la cabecera y el nombre nuevo", () => {
  const page = readFileSync(
    "src/app/(interno)/repertorio/[id]/page.tsx",
    "utf8",
  );
  it("no pinta MeetingNav ni el enlace a Materiales y usa SetlistHeader", () => {
    expect(page).not.toContain("<MeetingNav");
    expect(page).not.toContain("← Materiales");
    expect(page).toContain("<SetlistHeader");
    expect(page).toContain("<h1>Setlist</h1>");
    expect(page).not.toMatch(/<h1>Repertorio<\/h1>/);
  });
  it("ningún texto visible dice «repertorio»", () => {
    const visible = page
      .split("\n")
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
      .filter((line) => !/\/repertorio|repertoire/.test(line))
      .filter((line) => /repertorio/i.test(line));
    expect(visible).toEqual([]);
  });
});

describe("el nombre «Setlist» en avisos y botones", () => {
  it("el aviso lleva a «Ver setlist»", () => {
    expect(noticeLink("repertoire_shared", id)?.label).toBe("Ver setlist");
  });
});

describe("«Revisar y compartir» sin canciones", () => {
  const html = render(
    h(WorshipSummary, {
      meetingId: id,
      songs: [],
      note: null,
      editable: true,
      linkData: true,
    }),
  );
  it("no dice que todas tienen letra", () => {
    expect(html).not.toContain("Todas las canciones tienen letra.");
  });
  it("sale con «Salir del setlist»", () => {
    expect(html).toContain("Salir del setlist");
  });
});

describe("aire entre los grupos de «Revisar y compartir»", () => {
  const css = readAppCss();
  it("separa la aclaración y la playlist con 16 px", () => {
    expect(css).toMatch(
      /\[data-worship-summary\] > \* \+ \* \{ margin-top: var\(--space-4\); \}/,
    );
  });
});
