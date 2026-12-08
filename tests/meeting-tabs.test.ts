import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: vi.fn() }));

import {
  MeetingMoments,
  PREPARAR_ICONS,
} from "@/components/meeting/meeting-nav";
import { navIcons } from "@/components/nav-icons";
import { Library, ListMusic } from "lucide-react";
import type { MeetingNav } from "@/lib/meeting-nav";

const id = "11111111-1111-4111-8111-111111111111";
const base: MeetingNav = {
  title: "Culto del domingo",
  date: "2026-11-22",
  status: "published",
  published: true,
  canPlan: false,
  canEdit: false,
  canShare: false,
  canStaff: false,
  teams: [],
};
const planner: MeetingNav = {
  ...base,
  canPlan: true,
  canEdit: true,
  canShare: true,
  canStaff: true,
};
const draw = (nav: MeetingNav, sub: "programa" | "personas" = "programa") =>
  renderToStaticMarkup(h(MeetingMoments, { id, nav, moment: "preparar", sub }));
const subNav = (html: string) =>
  html.match(
    /<nav[^>]*aria-label="Secciones de la reunión"[^>]*>(.*?)<\/nav>/,
  )?.[1] ?? "";
const links = (html: string) =>
  [...subNav(html).matchAll(/<a ([^>]*)>(.*?)<\/a>/g)].map((x) => ({
    attrs: x[1],
    inner: x[2],
    text: x[2].replace(/<[^>]*>/g, ""),
  }));

// E4 (07/12/2026): one row of tabs, text only, so it fits at 360 px.
it("las pestañas de la fila única son solo texto y conservan su nombre", () => {
  const tabs = links(draw(planner));
  expect(tabs.map((t) => t.text)).toEqual([
    "Programa",
    "Personas",
    "En vivo",
    "Cierre",
  ]);
  for (const tab of tabs) {
    expect(tab.inner).not.toContain("<svg");
    expect(tab.attrs).not.toContain("aria-label");
  }
});

it("los íconos son los que la app ya usa para esos destinos; Música y Material tienen el suyo", () => {
  expect(PREPARAR_ICONS.programa).toBe(navIcons.cronograma);
  expect(PREPARAR_ICONS.personas).toBe(navIcons.personas);
  // 7.2: Música y Material se dibujan con los íconos de lista de música y de biblioteca.
  expect(PREPARAR_ICONS.musica).toBe(ListMusic);
  expect(PREPARAR_ICONS.material).toBe(Library);
});

it("la pestaña actual sigue marcada y cada una conserva su destino", () => {
  const tabs = links(draw(planner, "personas"));
  expect(tabs[0].attrs).toContain(`href="/cronograma/${id}"`);
  expect(tabs[0].attrs).not.toContain("aria-current");
  expect(tabs[1].attrs).toContain('aria-current="page"');
  expect(tabs[1].attrs).toContain(`href="/cronograma/${id}/personas"`);
  // Quien no edita sigue entrando a Programa por la consulta.
  const reader = links(draw({ ...base, canStaff: true }, "programa"));
  expect(reader[0].attrs).toContain(`href="/cronograma/${id}/ver"`);
});

it("sin nada que mostrar en Personas, la pestaña no aparece (misma regla de acceso)", () => {
  expect(draw(base)).not.toContain("/personas");
  // Un equipo solo no abre Personas: su contenido vive en Programa.
  expect(draw({ ...base, teams: [{ id, name: "Sonido" }] })).not.toContain(
    "/personas",
  );
  expect(draw({ ...base, canStaff: true })).toContain("/personas");
});

it("los momentos de arriba no llevan ícono", () => {
  const html = draw(planner);
  const moments = html.match(
    /<nav[^>]*aria-label="Secciones de la reunión"[^>]*>(.*?)<\/nav>/,
  )?.[1];
  expect(moments).toBeDefined();
  expect(moments).not.toContain("<svg");
});
