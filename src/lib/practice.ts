import {
  emptyBlock,
  headerBlock,
  isHeaderBlock,
  type Catalog,
  type EditorBlock,
  type EditorSnapshot,
} from "@/lib/editor/model";

// «Modo práctica»: the Sunday program as an example to try. It lives only in
// the browser, without people, so nothing is saved and nobody is notified.
const id = (n: number) =>
  `91000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const SECTIONS: [string, "public" | "internal", [string, number][]][] = [
  [
    "Antes del culto",
    "internal",
    [
      ["Prueba de sonido · A&A", 75],
      ["Prueba de sonido · Especial", 10],
      ["Intercesión", 20],
    ],
  ],
  [
    "Culto",
    "public",
    [
      ["A&A", 30],
      ["Ofrendas", 5],
      ["Especial", 5],
      ["Bienvenida, anuncios y oración por matrimonio", 15],
      ["Mensaje", 45],
      ["Entrega de certificados", 10],
      ["Cierre", 5],
    ],
  ],
];

/** The next Sunday after `today` (YYYY-MM-DD). */
function nextSunday(today: string) {
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + (7 - date.getUTCDay() || 7));
  return date.toISOString().slice(0, 10);
}

export function examplePractice(today: string): {
  snapshot: EditorSnapshot;
  catalog: Catalog;
} {
  const blocks = SECTIONS.flatMap(([title, visibility, rows]) => [
    { ...headerBlock(title), visibility },
    ...rows.map(([name, minutes]) => ({
      ...emptyBlock(name),
      visibility,
      durationSeconds: minutes * 60,
    })),
    // Fixed keys: a random one would differ between server and browser.
  ]).map((block, index) => ({ ...block, clientKey: id(100 + index) }));
  return {
    snapshot: {
      meetingId: id(1),
      version: 1,
      revisionId: null,
      publishedRevisionId: null,
      metadata: {
        title: "Reunión de ejemplo",
        date: nextSunday(today),
        startLocalTime: "08:45",
        timezone: "America/Argentina/Buenos_Aires",
        meetingTypeId: null,
        seriesId: null,
      },
      blocks,
    },
    catalog: {
      teams: [],
      people: [],
      roles: [],
      blockTypes: [],
      songs: [],
      announcements: [],
      messages: [],
      resources: [],
      meetingTypes: [],
      series: [],
    },
  };
}

/** The activity in course and the one after it; headers are not activities. */
export function practiceFocus(blocks: EditorBlock[], step: number) {
  const activities = blocks.filter((b) => !isHeaderBlock(b));
  return {
    current: activities[step] ?? null,
    next: activities[step + 1] ?? null,
    total: activities.length,
  };
}
