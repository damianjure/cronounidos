import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/cronograma/x",
  useSearchParams: () => new URLSearchParams(),
}));
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { demoEditor } from "@/lib/editor/demo";
import { freeBlock } from "@/lib/editor/model";

const render = (free = false) => {
  const { snapshot, catalog } = demoEditor();
  if (free) snapshot.blocks[0] = freeBlock();
  return renderToStaticMarkup(
    h(MeetingEditor, { initial: snapshot, catalog, demo: true }),
  ).replace(/<!-- -->/g, "");
};

// Everything the detail has always offered, in the order it is written.
const SECTIONS = [
  "Nombre de la actividad",
  "Notas privadas",
  "Indicación para en vivo",
  "Responsables (",
  "Canciones en orden (",
  "Anuncios (",
  "Mensaje (",
  "Recursos y enlaces (",
  "Actividades en simultáneo (",
  "Dividir en partes",
  "Opciones avanzadas",
];

const groups = (html: string) => {
  const out: Record<string, string> = {};
  const parts = html.split('data-detail-tab="').slice(1);
  for (const part of parts) out[part.slice(0, part.indexOf('"'))] = part;
  return out;
};

it("the detail still holds every section it had (characterization)", () => {
  const html = render();
  for (const section of SECTIONS) expect(html).toContain(section);
});

it("the detail has four tabs: Datos, Personas, Canciones, Más", () => {
  const html = render();
  const nav = html.match(
    /<nav[^>]*aria-label="Secciones de la actividad"[^>]*>(.*?)<\/nav>/,
  );
  expect(nav).not.toBeNull();
  const labels = [...nav![1].matchAll(/<button[^>]*>([^<]+)</g)].map((m) =>
    m[1].trim(),
  );
  expect(labels).toEqual(["Datos", "Personas", "Canciones", "Más"]);
  // Starts on Datos, announced as the current one.
  expect(nav![1]).toMatch(/<button[^>]*aria-current="true"[^>]*>Datos</);
  expect(html).toContain('data-active-tab="datos"');
  // The old anchor-jump buttons are gone.
  expect(html).not.toContain("Ir a canciones");
});

it("each section sits in exactly one tab", () => {
  const g = groups(render());
  expect(Object.keys(g)).toEqual(["datos", "personas", "canciones", "mas"]);
  expect(g.datos).toContain("Notas privadas");
  expect(g.datos).toContain("Indicación para en vivo");
  expect(g.personas).toContain("Responsables (");
  expect(g.canciones).toContain("Canciones en orden (");
  for (const text of [
    "Anuncios (",
    "Mensaje (",
    "Recursos y enlaces (",
    "Actividades en simultáneo (",
    "Dividir en partes",
    "Opciones avanzadas",
  ])
    expect(g.mas).toContain(text);
  // Each body is cut at the next tab marker, so a section cannot sit in two.
  expect(g.personas).not.toContain("Notas privadas");
  expect(g.canciones).not.toContain("Responsables (");
  expect(g.mas).not.toContain("Canciones en orden (");
});

it("a free-time block keeps only its own fields and shows no tabs", () => {
  const html = render(true);
  expect(html).toContain("Tiempo sin actividad");
  expect(html).not.toContain("Responsables (");
  expect(html).toMatch(
    /<nav[^>]*hidden=""[^>]*aria-label="Secciones de la actividad"|<nav[^>]*aria-label="Secciones de la actividad"[^>]*hidden=""/,
  );
});
