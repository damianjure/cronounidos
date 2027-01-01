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

// An activity that holds something of everything shows every tab.
const render = (free = false) => {
  const { snapshot, catalog } = demoEditor();
  const block = snapshot.blocks[0];
  block.songIds = [catalog.songs[0].id];
  block.messageIds = [catalog.messages[0].id];
  block.announcementIds = [catalog.announcements[0].id];
  block.fieldSchema = [{ key: "sala", label: "Sala", type: "text" }];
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
  "Canciones en orden",
  "Mensaje (",
  "Anuncios (",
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

it("a tab per content goes between Personas and Más", () => {
  const html = render();
  const nav = html.match(
    /<nav[^>]*aria-label="Secciones de la actividad"[^>]*>(.*?)<\/nav>/,
  );
  expect(nav).not.toBeNull();
  const labels = [...nav![1].matchAll(/<button[^>]*>([^<]+)</g)].map((m) =>
    m[1].trim(),
  );
  expect(labels).toEqual([
    "Datos",
    "Personas",
    "Canciones",
    "Mensaje",
    "Anuncios",
    "Más",
  ]);
  // Starts on Datos, announced as the current one.
  expect(nav![1]).toMatch(/<button[^>]*aria-current="true"[^>]*>Datos</);
  expect(html).toContain('data-active-tab="datos"');
  // The old anchor-jump buttons are gone.
  expect(html).not.toContain("Ir a canciones");
});

it("each section sits in exactly one tab", () => {
  const g = groups(render());
  expect(Object.keys(g)).toEqual([
    "datos",
    "personas",
    "canciones",
    "mensaje",
    "anuncios",
    "mas",
  ]);
  expect(g.mensaje).toContain("Mensaje (");
  expect(g.anuncios).toContain("Anuncios (");
  expect(g.datos).toContain("Nota para Coordinación");
  expect(g.datos).toContain("Indicación para en vivo");
  expect(g.personas).toContain("Responsables (");
  expect(g.canciones).toContain("Canciones en orden");
  for (const text of [
    "Recursos y enlaces (",
    "Actividades en simultáneo (",
    "Dividir en partes",
    "Opciones avanzadas",
  ])
    expect(g.mas).toContain(text);
  // Each body is cut at the next tab marker, so a section cannot sit in two.
  expect(g.personas).not.toContain("Nota para Coordinación");
  expect(g.canciones).not.toContain("Responsables (");
  for (const text of ["Canciones en orden", "Mensaje (", "Anuncios ("])
    expect(g.mas).not.toContain(text);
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
  // What the public agenda shows is chosen when publishing.
  expect(datos).not.toMatch(/Visibilidad|Enlace público|agenda/i);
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

it("Canciones: la lista con su tono, solo para leer", () => {
  const withSong = groups(
    renderWith((b, id) => {
      b.songIds = [id];
      b.songKeys = { [id]: "G" };
    }),
  ).canciones;
  expect(withSong).toContain('aria-label="Canciones en orden"');
  expect(withSong).toContain("Tono G");
  // They are loaded in the Setlist: nothing to choose or remove here.
  expect(withSong).not.toMatch(/<select|<input|Agregar canciones|Quitar/);
});
