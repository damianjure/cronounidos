import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { SortableBlock } from "@/components/editor/sortable-block";
import { blockSchema, type EditorBlock } from "@/lib/editor/model";
import { WorshipViewProvider } from "@/lib/worship/context";
import { worshipView, type WorshipView } from "@/lib/worship/view";

// Alabanza (S9, S10) · la tarjeta cerrada del programa (variante A del
// wireframe): el listado de canciones siempre visible, una marca solo cuando
// falta algo y el pie de hoy que abre el detalle. Se lee de la lectura acotada
// (get_worship_view): nunca letra, artista ni acordes. Datos ficticios.
const uid = (n: number) =>
  `80000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const worshipType = uid(500);
const otherType = uid(501);
const people = [
  { id: uid(1), name: "Ana Martínez" },
  { id: uid(2), name: "Luis Pérez" },
  { id: uid(3), name: "Carla Gómez Ruiz" },
];
const resp = (n: number) => ({
  assignmentId: null,
  personId: uid(n),
  teamId: null,
  roleId: null,
});
const block = (extra: Partial<EditorBlock> = {}): EditorBlock =>
  blockSchema.parse({
    id: null,
    clientKey: uid(100),
    blockTypeId: worshipType,
    teamId: null,
    name: "Alabanza",
    durationSeconds: 1200,
    visibility: "public",
    notes: "",
    fieldSchema: [],
    customFields: {},
    songIds: [],
    announcementIds: [],
    messageIds: [],
    resourceIds: [],
    responsibles: [],
    subactivities: [],
    ...extra,
  });
const view = (extra: Partial<WorshipView> = {}): WorshipView =>
  worshipView.parse({
    date: "2026-12-20",
    hasBlock: true,
    blockId: uid(900),
    blockTypeId: worshipType,
    blockTitle: "Alabanza",
    shared: { shared: true, version: 2, sharedAt: "2026-12-18T10:00:00Z" },
    source: "shared",
    leaderName: "Carla Díaz",
    songs: [
      {
        position: 0,
        title: "Digno es el Cordero",
        hasLyrics: true,
        leadIds: [uid(1)],
      },
      { position: 1, title: "Sublime gracia", hasLyrics: false, leadIds: [] },
      {
        position: 2,
        title: "Rey de reyes",
        hasLyrics: true,
        leadIds: [uid(2), uid(3)],
        youtubeUrl: "https://www.youtube.com/watch?v=abcFicticio",
      },
    ],
    ...extra,
  });
const render = (
  b: EditorBlock,
  day: WorshipView | null,
  list = people,
): string => {
  const card = h(SortableBlock, {
    block: b,
    typeName: "Alabanza",
    people: list,
    time: { label: "11:13", dayOffset: 0 },
    index: 0,
    count: 1,
    selected: false,
    busy: false,
    keyboardActive: false,
    keyboardTarget: false,
    onKeyboardToggle: () => {},
    onKeyboardMove: () => {},
    onKeyboardCancel: () => {},
    onSelect: () => {},
    onMove: () => {},
  });
  return renderToStaticMarkup(
    h(WorshipViewProvider, { value: day, children: card }),
  ).replaceAll("<!-- -->", "");
};
const before = (html: string, marker: string) =>
  html.slice(0, html.indexOf(marker));
const times = (html: string, text: string) => html.split(text).length - 1;
const TAB = (html: string) => html.indexOf("<details");

it("la lista de canciones se ve sin abrir el desplegable", () => {
  const html = render(block(), view());
  for (const title of [
    "Digno es el Cordero",
    "Sublime gracia",
    "Rey de reyes",
  ]) {
    expect(html).toContain(title);
    // Cada título está antes del primer desplegable: la lista no está cerrada.
    expect(html.indexOf(title)).toBeLessThan(TAB(html));
  }
  expect(html).toContain('data-worship-list="true"');
  expect(html).toContain('aria-label="Canciones de Alabanza"');
});

it("marca solo lo que falta: chip «Sin letra» y «sin voz» suave", () => {
  const html = render(block(), view());
  // Una sola canción sin letra y una sola sin voz: una marca de cada una.
  expect(times(html, 'data-tone="pending"')).toBe(1);
  expect(html).toContain("Sin letra");
  expect(times(html, "sin voz</small>")).toBe(1);
  // Lo que está completo no lleva marca: las dos canciones con letra y con voz
  // no agregan chips.
  expect(times(html, "Sin letra")).toBe(1);
});

it("el pie conserva el contador de hoy y abre el detalle", () => {
  const html = render(
    block({ responsibles: [resp(1), resp(2), resp(3)] }),
    view(),
  );
  expect(html).toContain("3 canciones");
  expect(html).toContain("1 sin voz principal");
  expect(html).toContain('data-worship-detail="true"');
  // Dentro del detalle: responsable del día, equipo y canciones con su voz.
  const detail = html.slice(TAB(html));
  expect(detail).toContain("Responsable del día");
  expect(detail).toContain("Carla Díaz");
  expect(detail).toContain("Ana Martínez, Luis Pérez, Carla Gómez Ruiz");
  // Las voces, con el nombre largo que esta sesión ya puede leer.
  expect(detail).toContain("Luis Pérez · Carla Gómez Ruiz");
  expect(detail).toContain("Sin voz"); // la canción que no tiene ninguna
});

it("el detalle enlaza YouTube y Spotify solo cuando existen y son https", () => {
  const html = render(
    block({ responsibles: [resp(1)] }),
    view({
      songs: [
        {
          position: 0,
          title: "Con ambos",
          hasLyrics: true,
          leadIds: [],
          youtubeUrl: "https://www.youtube.com/watch?v=abc",
          spotifyUrl: "https://open.spotify.com/track/abc",
        },
        {
          position: 1,
          title: "Enlace inseguro",
          hasLyrics: true,
          leadIds: [],
          spotifyUrl: "javascript:alert(1)",
        },
        { position: 2, title: "Sin enlaces", hasLyrics: true, leadIds: [] },
        {
          position: 3,
          title: "Solo Spotify",
          hasLyrics: true,
          leadIds: [],
          spotifyUrl: "https://open.spotify.com/track/xyz",
        },
      ],
    }),
  );
  const detail = html.slice(TAB(html));
  expect(detail).toContain('href="https://www.youtube.com/watch?v=abc"');
  expect(detail).toContain('href="https://open.spotify.com/track/abc"');
  expect(detail).toContain('rel="noopener noreferrer"');
  expect(detail).not.toContain("javascript:");
  // Solo el ícono, con nombre accesible: una vez por enlace cargado.
  expect(times(detail, 'aria-label="Abrir Con ambos en YouTube"')).toBe(1);
  expect(times(detail, 'aria-label="Abrir Con ambos en Spotify"')).toBe(1);
  expect(detail).not.toContain(">YouTube</a>");
  // Un solo enlace cargado: un solo ícono; ninguno: ninguno.
  expect(detail).not.toContain("Abrir Sin enlaces en");
  expect(detail).toContain('aria-label="Abrir Solo Spotify en Spotify"');
  expect(detail).not.toContain("Abrir Solo Spotify en YouTube");
  expect(detail).not.toContain("Abrir Enlace inseguro en");
});

it("la línea de personas de hoy se muda al detalle y el nombre del día va arriba", () => {
  const html = render(
    block({ responsibles: [resp(1), resp(2), resp(3)] }),
    view(),
  );
  const head = before(html, "<details");
  expect(head).toContain("Responsable: Carla Díaz");
  // «Ana M., Luis P. +1» ya no está en la tarjeta cerrada...
  expect(head).not.toContain("Ana M., Luis P. +1");
  // ...pero sí en el detalle, con los nombres completos.
  expect(html.slice(TAB(html))).toContain(
    "Ana Martínez, Luis Pérez, Carla Gómez Ruiz",
  );
});

it("sin nombre para el día la línea de personas sigue donde estaba", () => {
  const html = render(
    block({ responsibles: [resp(1)] }),
    view({ leaderName: null }),
  );
  expect(before(html, "<details")).toContain("Ana M.");
  expect(before(html, "<details")).not.toContain("Responsable:");
});

it("una voz que este lector no puede ver no deja un hueco ni un error", () => {
  const html = render(block(), view(), []);
  const detail = html.slice(TAB(html));
  expect(detail).toContain("Voz asignada");
  expect(detail).not.toContain("Persona sin nombre");
});

it("sin canciones compartidas no se inventa una lista ni un pie", () => {
  const html = render(block(), view({ source: null, songs: [] }));
  expect(html).not.toContain('data-worship-list="true"');
  expect(html).not.toContain('data-worship-detail="true"');
  expect(html).not.toContain("Responsable: Carla Díaz");
  // La tarjeta de hoy sigue: la línea de personas está en su lugar.
  expect(html).toContain('class="block-people block-people-empty"');
});

it("otro tipo de actividad queda exactamente como hoy", () => {
  const html = render(
    block({ blockTypeId: otherType, songIds: [uid(1)] }),
    view(),
  );
  expect(html).not.toContain('data-worship-list="true"');
  expect(html).not.toContain('data-worship-detail="true"');
  // El desplegable de siempre, con su selector de voz principal.
  expect(html).toContain('class="block-songs"');
  expect(html).toContain("<select");
  expect(html).toContain("Sin voz principal");
});

it("una reunión vieja (block_songs) conserva su desplegable de hoy", () => {
  const html = render(
    block({ songIds: [uid(1)], songLeads: { [uid(1)]: uid(2) } }),
    view({
      source: "block_songs",
      shared: { shared: false, version: null, sharedAt: null },
      leaderName: null,
      songs: [
        {
          position: 0,
          title: "Rey de reyes",
          hasLyrics: true,
          leadIds: [uid(2)],
        },
      ],
    }),
  );
  // El listado está siempre a la vista...
  expect(html).toContain('data-worship-list="true"');
  // ...y el selector de voz principal de hoy sigue ahí (S11).
  expect(html).toContain("<select");
  expect(html).not.toContain('data-worship-detail="true"');
});
