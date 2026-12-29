import { expect, it } from "vitest";
import { sharedWorshipSongs, worshipBlockSongs } from "@/lib/live/songs";
import { worshipView, type WorshipView } from "@/lib/worship/view";

// Alabanza (S9, S11) · «Sigue» en En vivo: para las reuniones nuevas las
// canciones y la voz principal se leen de la lectura acotada del día; las
// viejas siguen leyendo block_songs como hoy. La tarjeta muestra los mismos
// tres estados de siempre: el nombre corto, «Voz asignada» cuando hay voz y no
// se puede ver el nombre, y «Sin voz» cuando no hay ninguna. Datos ficticios.
const uuid = (n: number) =>
  `70000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const people = [
  { id: uuid(1), first_name: "Carla", last_name: "Díaz" },
  { id: uuid(2), first_name: "Tomás", last_name: "" },
];
const view = (extra: Partial<WorshipView> = {}): WorshipView =>
  worshipView.parse({
    date: "2026-12-20",
    hasBlock: true,
    blockId: uuid(10),
    blockTypeId: uuid(11),
    blockTitle: "Alabanza",
    shared: { shared: true, version: 1, sharedAt: "2026-12-18T10:00:00Z" },
    source: "shared",
    leaderName: "Carla Díaz",
    songs: [
      {
        position: 0,
        title: "Digno es el Cordero",
        hasLyrics: true,
        leadIds: [uuid(1)],
      },
      { position: 1, title: "Sublime gracia", hasLyrics: false, leadIds: [] },
      {
        position: 2,
        title: "Rey de reyes",
        hasLyrics: true,
        leadIds: [uuid(2), uuid(9)],
      },
    ],
    ...extra,
  });

it("muestra el nombre corto, «Voz asignada» o «Sin voz», como hoy", () => {
  const songs = worshipBlockSongs(view().songs, people);
  expect(songs.map((s) => [s.title, s.leadName, s.hasLead])).toEqual([
    ["Digno es el Cordero", "Carla D.", true],
    // Sin voz: la base dice que no hay ninguna, y la tarjeta lo dice.
    ["Sublime gracia", null, false],
    // Una de las voces no se puede ver: queda la que sí, sin error.
    ["Rey de reyes", "Tomás", true],
  ]);
  // Ida y vuelta de las claves de la lista.
  expect(songs.map((s) => s.key)).toEqual([
    "posicion-0",
    "posicion-1",
    "posicion-2",
  ]);
});

it("con todas las voces fuera de alcance dice «Voz asignada»", () => {
  const songs = worshipBlockSongs(view().songs, []);
  expect(songs[0]).toMatchObject({ leadName: null, hasLead: true });
  expect(songs[1]).toMatchObject({ leadName: null, hasLead: false });
});

it("con varias voces se nombran todas, en orden", () => {
  const songs = worshipBlockSongs(
    [
      {
        position: 0,
        title: "Nada es imposible",
        hasLyrics: true,
        leadIds: [uuid(2), uuid(1)],
      },
    ],
    people,
  );
  expect(songs[0].leadName).toBe("Tomás · Carla D.");
});

it("solo reemplaza la lectura vieja cuando las canciones son del repertorio compartido", () => {
  expect(
    sharedWorshipSongs(view(), uuid(10), people)?.map((s) => s.title),
  ).toEqual(["Digno es el Cordero", "Sublime gracia", "Rey de reyes"]);
  // Otra actividad, otro día sin copia compartida o una reunión vieja: null y
  // la tarjeta sigue leyendo block_songs como hoy (S11).
  expect(sharedWorshipSongs(view(), uuid(12), people)).toBeNull();
  expect(sharedWorshipSongs(view(), null, people)).toBeNull();
  expect(sharedWorshipSongs(null, uuid(10), people)).toBeNull();
  expect(
    sharedWorshipSongs(view({ source: "block_songs" }), uuid(10), people),
  ).toBeNull();
  expect(sharedWorshipSongs(view({ songs: [] }), uuid(10), people)).toBeNull();
});

// Una sola lista (29/12/2026): las canciones de las demás actividades también
// salen del Setlist compartido; sin ninguna ahí, la actividad lee lo de antes.
it("otra actividad muestra las que el Setlist puso en ella", () => {
  const [first, second, third] = view().songs;
  const shared = view({
    songs: [
      { ...first, blockId: uuid(10) },
      second,
      { ...third, blockId: uuid(20) },
    ],
  });
  const titles = (block: string) =>
    sharedWorshipSongs(shared, block, people)?.map((s) => s.title) ?? null;
  expect(titles(uuid(20))).toEqual(["Rey de reyes"]);
  expect(titles(uuid(10))).toHaveLength(3);
  expect(titles(uuid(30))).toBeNull();
  expect(
    sharedWorshipSongs(
      { ...shared, source: "draft" } as never,
      uuid(20),
      people,
    ),
  ).toBeNull();
});

it("una canción quitada del Setlist no vuelve por lo que tenía el programa", () => {
  const settled = view({ programSongs: false });
  // Lista vacía y no null: la tarjeta deja de leer block_songs.
  expect(sharedWorshipSongs(settled, uuid(20), people)).toEqual([]);
  expect(sharedWorshipSongs(view(), uuid(20), people)).toBeNull();
});
it("la que se toca en dos actividades está en las dos", () => {
  const [first] = view().songs;
  const both = view({
    songs: [{ ...first, blockId: uuid(10), alsoBlockIds: [uuid(20)] }],
  });
  expect(sharedWorshipSongs(both, uuid(20), people)).toHaveLength(1);
  expect(sharedWorshipSongs(both, uuid(30), people)).toBeNull();
});
