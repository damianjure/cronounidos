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
import { cssValue } from "./helpers/css-rules";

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
  "Nota para Coordinación",
  "Indicación para en vivo",
  "Responsables (",
  "En orden · ",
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
  expect(g.datos).toContain("Nota para Coordinación");
  expect(g.datos).toContain("Indicación para en vivo");
  expect(g.personas).toContain("Responsables (");
  expect(g.canciones).toContain("En orden · ");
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
  expect(g.personas).not.toContain("Nota para Coordinación");
  expect(g.canciones).not.toContain("Responsables (");
  expect(g.mas).not.toContain("En orden · ");
});

it("a free-time block keeps only its own fields and shows no tabs", () => {
  const html = render(true);
  expect(html).toContain("Tiempo sin actividad");
  expect(html).not.toContain("Responsables (");
  expect(html).toMatch(
    /<nav[^>]*hidden=""[^>]*aria-label="Secciones de la actividad"|<nav[^>]*aria-label="Secciones de la actividad"[^>]*hidden=""/,
  );
});

// Editor de actividad (plan UI/UX 17/12/2026, tanda 5).
const renderWith = (
  patch: (
    b: ReturnType<typeof demoEditor>["snapshot"]["blocks"][number],
    songId: string,
  ) => void,
) => {
  const { snapshot, catalog } = demoEditor();
  patch(snapshot.blocks[0], catalog.songs[0].id);
  return renderToStaticMarkup(
    h(MeetingEditor, { initial: snapshot, catalog, demo: true }),
  ).replace(/<!-- -->/g, "");
};

it("Subir y Bajar están en el menú «···» de la hoja, no en una fila propia", () => {
  const html = render();
  expect(html).not.toContain("block-detail-move");
  const panel = html.slice(
    html.indexOf('aria-label="Más acciones de actividad"'),
  );
  expect(panel.slice(0, panel.indexOf("</details>"))).toMatch(
    /Subir[\s\S]*Bajar/,
  );
});

it("Nombre va a todo el ancho en la hoja del celular y comparte fila con Minutos en escritorio", () => {
  const columns = (selector: string) =>
    cssValue(selector, "grid-template-columns");
  expect(columns(".detail-sheet .name-minutes")).toBe("minmax(0, 1fr)");
  expect(columns(".name-minutes")).toBe("minmax(0, 1fr) auto");
});

it("Minutos lleva «−» y «+» de a 5, y Datos no se pliega", () => {
  const datos = groups(render()).datos;
  expect(datos).toContain("name-minutes");
  expect(datos).toContain('aria-label="Quitar 5 minutos"');
  expect(datos).toContain('aria-label="Sumar 5 minutos"');
  expect(datos).toContain(">Nombre<");
  expect(datos).toContain(">Minutos<");
  expect(datos).not.toContain("<details");
  expect(datos).toContain("Enlace público");
  expect(datos).not.toContain("Actividad visible en");
});

it("la nota vacía es «+ Nota para Coordinación» y con texto el campo ya está abierto", () => {
  const empty = groups(
    renderWith((b) => {
      b.notes = "";
    }),
  ).datos;
  expect(empty).toContain("+ Nota para Coordinación");
  expect(empty).not.toContain("<textarea");
  const filled = groups(
    renderWith((b) => {
      b.notes = "Nota ficticia";
    }),
  ).datos;
  expect(filled).toContain("<textarea");
  expect(filled).toContain("Nota ficticia");
  expect(filled).not.toContain("+ Nota para Coordinación");
});

it("Canciones: el tono va en la fila de cada canción y el catálogo es a pedido", () => {
  const withSong = groups(
    renderWith((b, id) => {
      b.songIds = [id];
      b.songKeys = { [id]: "G" };
    }),
  ).canciones;
  expect(withSong).toContain("En orden · 1");
  expect(withSong).toContain("Tono de ");
  expect(withSong).toContain('<option value="G" selected="">Tono G</option>');
  expect(withSong).not.toContain("Tono de cada canción");
  expect(withSong).toContain("+ Agregar canciones");
  expect(withSong).not.toContain("catalog-results");
  const empty = groups(
    renderWith((b) => {
      b.songIds = [];
    }),
  ).canciones;
  expect(empty).toContain("catalog-results");
  expect(empty).not.toContain("+ Agregar canciones");
});
