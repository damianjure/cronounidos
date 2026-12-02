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
  html.match(/<nav[^>]*aria-label="Preparar"[^>]*>(.*?)<\/nav>/)?.[1] ?? "";
const links = (html: string) =>
  [...subNav(html).matchAll(/<a ([^>]*)>(.*?)<\/a>/g)].map((x) => ({
    attrs: x[1],
    inner: x[2],
    text: x[2].replace(/<[^>]*>/g, ""),
  }));

it("cada pestaña de Preparar lleva un ícono decorativo y conserva su nombre", () => {
  const tabs = links(draw(planner));
  expect(tabs.map((t) => t.text)).toEqual(["Programa", "Personas"]);
  for (const tab of tabs) {
    expect(tab.inner).toMatch(/^<svg[^>]*aria-hidden="true"/);
    // El nombre accesible sigue siendo el texto: el ícono no lo reemplaza.
    expect(tab.attrs).not.toContain("aria-label");
  }
  expect(tabs[0].inner).toContain("lucide-layout-list");
  expect(tabs[1].inner).toContain("lucide-users");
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

it("sin nada que mostrar en Personas, la fila de pestañas no aparece (misma regla de acceso)", () => {
  expect(draw(base)).not.toContain('aria-label="Preparar"');
  // Un equipo solo no abre Personas: su contenido vive en Programa.
  expect(draw({ ...base, teams: [{ id, name: "Sonido" }] })).not.toContain(
    'aria-label="Preparar"',
  );
  expect(draw({ ...base, canStaff: true })).toContain('aria-label="Preparar"');
});

it("los momentos de arriba no llevan ícono", () => {
  const html = draw(planner);
  const moments = html.match(
    /<nav[^>]*aria-label="Momentos de la reunión"[^>]*>(.*?)<\/nav>/,
  )?.[1];
  expect(moments).toBeDefined();
  expect(moments).not.toContain("<svg");
});
