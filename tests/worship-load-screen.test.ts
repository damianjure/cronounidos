import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SongVoices } from "@/components/music/song-voices";
import { WorshipDayTeam } from "@/components/music/worship-day-team";
import { WorshipSummary } from "@/components/music/worship-summary";
import { worshipDay } from "@/lib/music/worship";

// Alabanza (S4) · la carga en Música: el equipo del día con su líder, las voces
// por canción y el resumen de salida. Lo que acá se verifica es la forma que
// pinta el servidor —el aviso de letra siempre visible, el de enlaces callado y
// opcional, la salida que nunca se bloquea y el tope de tres voces—; los cambios
// de estado en el navegador (marcar y desmarcar) quedan a cargo de las funciones
// puras de lib/music/worship, que se prueban aparte.
vi.mock("@/app/(interno)/repertorio/[id]/actions", () => ({
  saveSongToneVoices: vi.fn(),
  saveSongVoices: vi.fn(),
  saveWorshipNote: vi.fn(),
  saveWorshipTeam: vi.fn(),
}));
vi.mock("@/app/(interno)/canciones/actions", () => ({
  saveSongLyrics: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const meeting = "60000000-0000-4000-8000-000000000900";
const uid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const render = (element: ReturnType<typeof h>) =>
  renderToStaticMarkup(element).replaceAll("<!-- -->", "");

const songs = [
  {
    songId: uid(1),
    title: "Digno es el Cordero",
    lyrics: "Letra completa",
    youtubeUrl: "https://www.youtube.com/watch?v=abcFicticio",
    spotifyUrl: null,
  },
  {
    songId: uid(2),
    title: "Sublime gracia",
    lyrics: "   ",
    youtubeUrl: null,
    spotifyUrl: null,
  },
  {
    songId: uid(3),
    title: "Rey de reyes",
    lyrics: null,
    youtubeUrl: null,
    spotifyUrl: null,
  },
];

describe("el resumen de salida", () => {
  const summary = () =>
    render(
      h(WorshipSummary, {
        meetingId: meeting,
        songs,
        note: null,
        editable: true,
        linkData: true,
      }),
    );

  it("la falta de letra se ve primero, resaltada y con el editor ahí mismo", () => {
    const html = summary();
    expect(html).toContain('data-worship-missing-lyrics="true"');
    expect(html).toContain('class="notice"');
    expect(html).toContain("Sublime gracia");
    expect(html).toContain("Rey de reyes");
    // La que tiene letra no se lista como faltante.
    expect(
      html
        .slice(html.indexOf("data-worship-missing-lyrics"))
        .includes("Digno es el Cordero"),
    ).toBe(false);
    // Se carga la letra con el editor de siempre, sin salir de la pantalla.
    expect(html.match(/name="lyrics"/g)).toHaveLength(2);
    expect(html).toContain("Guardar letra");
    expect(html.indexOf("data-worship-missing-lyrics")).toBeLessThan(
      html.indexOf("<details"),
    );
  });

  it("los enlaces faltantes son secundarios, opcionales y no bloquean", () => {
    const html = summary();
    const links = html.slice(html.indexOf('data-worship-missing-links="true"'));
    expect(links).toContain("opcional");
    expect(links).toContain("Rey de reyes");
    // Ninguna canción del enlace lleva el resaltado del aviso de letra.
    expect(links.slice(0, links.indexOf("</p>"))).not.toContain(
      'class="notice"',
    );
    expect(html).toContain("No frena «Compartir»");
  });

  it("se puede cerrar igual: la salida es un enlace y la nota no es obligatoria", () => {
    const html = summary();
    expect(html).toContain('href="/repertorio"');
    expect(html).toContain("Salir del setlist");
    // La aclaración es libre; el `required` que sí tiene la letra es el del
    // editor de siempre (no se toca acá).
    const noteField = html.match(/<textarea[^>]*name="note"[^>]*>/)?.[0] ?? "";
    expect(noteField).toContain('name="note"');
    expect(noteField).not.toContain("required");
    expect(html).toContain('name="note"');
    expect(html).toContain("No frena «Compartir»");
  });

  it("la nota escrita se puede corregir y se ve tal como quedó", () => {
    const html = render(
      h(WorshipSummary, {
        meetingId: meeting,
        songs,
        note: "Falta la letra de la 3.",
        editable: true,
        linkData: true,
      }),
    );
    expect(html).toContain("Falta la letra de la 3.");
    expect(html).toContain("Guardar la aclaración");
  });

  it("sin nada faltante lo dice y no inventa un aviso", () => {
    const html = render(
      h(WorshipSummary, {
        meetingId: meeting,
        songs: [songs[0]],
        note: null,
        editable: false,
        linkData: true,
      }),
    );
    expect(html).not.toContain('data-worship-missing-lyrics="true"');
    expect(html).not.toContain('data-worship-missing-links="true"');
    expect(html).toContain("Todas las canciones tienen letra");
    // Sin permiso de escritura no se ofrece cargar ni aclarar.
    expect(html).not.toContain('name="lyrics"');
    expect(html).not.toContain('name="note"');
  });
});

describe("el equipo del día y quién lidera", () => {
  const day = (extra: Record<string, unknown> = {}) =>
    worshipDay.parse({
      canWrite: true,
      team: [],
      candidates: [
        { personId: uid(1), name: "Ana Martínez" },
        { personId: uid(2), name: "Luis Pérez" },
      ],
      note: null,
      ...extra,
    });

  it("sin nadie elegido avisa que es opcional y deja hacerlo después", () => {
    const html = render(
      h(WorshipDayTeam, { meetingId: meeting, day: day(), editable: true }),
    );
    expect(html).toContain("Todavía no elegiste a nadie");
    // Nada obligatorio: se puede guardar sin elegir a nadie y seguir cargando.
    expect(html).not.toMatch(/<(input|select)[^>]*required/);
    expect(html).toContain("Ana Martínez");
    expect(html).toContain("Guardar equipo del día");
  });

  it("el equipo son pills: las elegidas quedan marcadas y quien lidera lleva la estrella", () => {
    const html = render(
      h(WorshipDayTeam, {
        meetingId: meeting,
        editable: true,
        day: day({
          team: [
            { personId: uid(2), name: "Luis Pérez", leads: false },
            { personId: uid(1), name: "Ana Martínez", leads: true },
          ],
        }),
      }),
    );
    // Todas las personas de Música son pills; las dos elegidas están marcadas.
    expect(html).toContain("Ana Martínez");
    expect(html).toContain("Luis Pérez");
    // Y quien lidera lo está también en su propia pregunta.
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(3);
    expect(html).toContain("Lidera");
    expect(html).toContain("★");
    // El formulario manda las elegidas y quién lidera.
    expect(html).toContain(`name="person" value="${uid(2)}"`);
    expect(html).toContain(`name="person" value="${uid(1)}"`);
    expect(html).toContain(`name="leader" value="${uid(1)}"`);
    // Quien lidera se toca entre las personas elegidas: no se escribe.
    expect(html).toContain("Quién lidera (opcional)");
    expect(html).not.toContain('role="combobox"');
    // Un equipo guardado nunca se dice propuesto.
    expect(html).toContain("Lidera Ana Martínez · Luis");
    expect(html).not.toContain("Propuesto");
  });

  it("propone a quienes tienen puesto, sin líder y diciendo que no está guardado", () => {
    const html = render(
      h(WorshipDayTeam, {
        meetingId: meeting,
        day: day(),
        proposed: [uid(2)],
        editable: true,
      }),
    );
    expect(html).toContain("Propuesto, sin guardar · 1");
    expect(html).toContain("Salen de los puestos de Música.");
    expect(html).toContain(`name="person" value="${uid(2)}"`);
    expect(html).not.toContain(`name="person" value="${uid(1)}"`);
    expect(html).toContain('name="leader" value=""');
    expect(html).not.toContain("★");
    // Quién lidera se elige solo entre las personas elegidas.
    const lead = html.slice(html.indexOf("Quién lidera"));
    expect(lead).toContain("Luis Pérez");
    expect(lead).not.toContain("Ana Martínez");
  });

  it("con un equipo guardado la propuesta no lo pisa", () => {
    const html = render(
      h(WorshipDayTeam, {
        meetingId: meeting,
        day: day({
          team: [{ personId: uid(1), name: "Ana Martínez", leads: false }],
        }),
        proposed: [uid(2)],
        editable: true,
      }),
    );
    expect(html).not.toContain("Propuesto");
    expect(html).toContain(`name="person" value="${uid(1)}"`);
    expect(html).not.toContain(`name="person" value="${uid(2)}"`);
  });

  it("sin nadie elegido no pregunta quién lidera", () => {
    const html = render(
      h(WorshipDayTeam, { meetingId: meeting, day: day(), editable: true }),
    );
    expect(html).not.toContain("Quién lidera");
    expect(html).toContain('name="leader" value=""');
  });

  it("quien no escribe no ve el formulario", () => {
    const html = render(
      h(WorshipDayTeam, {
        meetingId: meeting,
        editable: false,
        day: day({ canWrite: false }),
      }),
    );
    expect(html).not.toContain('name="leader"');
    expect(html).toContain("El equipo del día todavía no está elegido.");
  });
});

describe("las voces de cada canción", () => {
  const people = [
    { personId: uid(1), name: "Ana Martínez" },
    { personId: uid(2), name: "Luis Pérez" },
    { personId: uid(3), name: "Carla Gómez" },
    { personId: uid(4), name: "Nadia Paz" },
  ];
  const voices = (leads: { personId: string; name: string | null }[]) =>
    render(
      h(SongVoices, {
        meetingId: meeting,
        songId: uid(20),
        title: "Digno es el Cordero",
        leads,
        options: people,
        editable: true,
        version: 1,
        currentKey: null,
      }),
    );

  it("muestra las voces guardadas en orden y deja sumar una", () => {
    const html = voices([
      { personId: uid(2), name: "Luis Pérez" },
      { personId: uid(3), name: null },
    ]);
    expect(html.match(/name="voice"/g)).toHaveLength(2);
    expect(html).toContain("Luis Pérez");
    const more =
      html.match(/<button[^>]*>\s*\+ Otra voz\s*<\/button>/)?.[0] ?? "";
    expect(more).toContain("+ Otra voz");
    expect(more).not.toContain("disabled");
    expect(html).toContain("Guardar");
    expect(html).not.toContain("Guardar voces");
  });

  it("con tres voces el tope se ve y no se ofrece una cuarta", () => {
    const html = voices([
      { personId: uid(1), name: "Ana Martínez" },
      { personId: uid(2), name: "Luis Pérez" },
      { personId: uid(3), name: "Carla Gómez" },
    ]);
    expect(html.match(/name="voice"/g)).toHaveLength(3);
    expect(html).toContain("hasta tres, opcional");
    expect(html).not.toContain("+ Otra voz");
  });

  it("sin voces la primera ya está a la vista y no frena el guardado", () => {
    const html = voices([]);
    expect(html.match(/name="voice"/g)).toHaveLength(1);
    expect(html).toContain("Elegí una persona");
    // Vacía no hay nada que quitar, y todavía no se pide una segunda.
    expect(html).not.toContain("Quitar voz");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>\s*\+ Otra voz/);
    expect(html).toMatch(/<button(?![^>]*disabled)[^>]*type="submit"/);
  });

  it("sin personas para elegir lo dice y no rompe la canción", () => {
    const html = render(
      h(SongVoices, {
        meetingId: meeting,
        songId: uid(20),
        title: "Digno es el Cordero",
        leads: [],
        options: [],
        editable: true,
        version: 1,
        currentKey: null,
      }),
    );
    expect(html).toContain("Todavía no hay personas para elegir");
    expect(html).toContain("Digno es el Cordero");
    expect(html).not.toContain('name="voice"');
  });
});

describe("la pantalla del repertorio arma la carga en su orden", () => {
  const page = readFileSync(
    "src/app/(interno)/repertorio/[id]/page.tsx",
    "utf8",
  );

  it("pinta el equipo del día, las voces y el resumen con sus lecturas", () => {
    for (const kept of [
      'from "@/components/music/worship-day-team"',
      'from "@/components/music/song-voices"',
      'from "@/components/music/worship-summary"',
      'rpc("get_worship_day"',
      'rpc("get_song_lead_voices"',
      "<WorshipDayTeam",
      "<SongVoices",
      "<WorshipSummary",
    ])
      expect(page).toContain(kept);
  });

  it("el cierre «Revisar y compartir» va al final de la carga y no plegado", () => {
    const summary = page.indexOf("<WorshipSummary");
    expect(summary).toBeGreaterThan(0);
    // Después de las canciones y de los pliegues, y fuera de cualquier
    // desplegable: Música no termina sin ver qué falta y sin poder compartir.
    const songs = page.indexOf("{data.items.map((s, index)");
    expect(songs).toBeGreaterThan(0);
    expect(summary).toBeGreaterThan(songs);
    expect(summary).toBeGreaterThan(
      page.indexOf('className="panel song-fold"'),
    );
    expect(page.indexOf("<WorshipDayTeam")).toBeLessThan(songs);
  });

  it("no duplica el orden de las canciones ni el «Compartir» de siempre", () => {
    expect(page).toContain("action={shareRepertoire}");
    expect(page).toContain("action={moveSong}");
    // Un solo camino de orden: el de hoy, sin una segunda pantalla.
    expect(page.match(/action=\{moveSong\}/g)).toHaveLength(1);
  });

  it("la playlist y «Compartir» viven dentro del cierre, no en pliegues aparte", () => {
    const summary = page.indexOf("<WorshipSummary");
    expect(page.indexOf("action={shareRepertoire}")).toBeGreaterThan(summary);
    expect(page.indexOf("action={savePlaylist}")).toBeGreaterThan(summary);
    // El enlace de salto de antes ya no hace falta: el cierre es lo último.
    expect(page).not.toContain('href="#resumen-alabanza"');
  });
});
