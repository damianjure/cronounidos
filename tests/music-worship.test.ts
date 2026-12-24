import { describe, expect, it } from "vitest";
import {
  MAX_LEAD_VOICES,
  addVoice,
  exitSummary,
  hasLyrics,
  linkGapText,
  missingLinks,
  missingLyrics,
  parseSongLeadVoices,
  parseWorshipDay,
  proposedDayTeam,
  removeVoice,
  shareAvailable,
  teamOfDay,
  voiceOptions,
  voicesFull,
  worshipDay,
} from "@/lib/music/worship";

// Alabanza (S4) · «Carga en Música». Las reglas que la pantalla no puede
// inventar sola: qué canción no tiene letra (una llamada de atención que queda),
// qué canción no tiene enlace (secundario y opcional), de una a tres voces por
// canción, y el equipo del día con su líder, que es opcional. Datos ficticios.
const uid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const song = (
  n: number,
  extra: Partial<{
    lyrics: string | null;
    youtubeUrl: string | null;
    spotifyUrl: string | null;
  }> = {},
) => ({
  songId: uid(n),
  title: `Canción ${n}`,
  lyrics: "Letra cargada",
  youtubeUrl: "https://www.youtube.com/watch?v=abcFicticio",
  spotifyUrl: "https://open.spotify.com/track/abcdefghijklmnopqrstuv",
  ...extra,
});

describe("letras: la llamada de atención que queda siempre", () => {
  it("una letra vacía, con espacios o nula cuenta como faltante", () => {
    const songs = [
      song(1),
      song(2, { lyrics: null }),
      song(3, { lyrics: "" }),
      song(4, { lyrics: "   \n\t " }),
    ];
    expect(missingLyrics(songs).map((s) => s.songId)).toEqual([
      uid(2),
      uid(3),
      uid(4),
    ]);
    expect(hasLyrics(songs[0])).toBe(true);
    expect(hasLyrics(songs[3])).toBe(false);
  });

  it("respeta el orden del repertorio y no agrega ni quita canciones", () => {
    const songs = [song(1, { lyrics: " " }), song(2), song(3, { lyrics: "" })];
    expect(missingLyrics(songs).map((s) => s.songId)).toEqual([uid(1), uid(3)]);
    expect(missingLyrics([])).toEqual([]);
  });
});

describe("enlaces: secundarios y opcionales", () => {
  it("solo se lista la canción que no tiene ni YouTube ni Spotify", () => {
    const songs = [
      song(1),
      song(2, { youtubeUrl: null, spotifyUrl: null }),
      song(3, { spotifyUrl: null }),
      song(4, { youtubeUrl: null }),
    ];
    // Tener uno de los dos alcanza para escucharla: no es un faltante.
    expect(missingLinks(songs).map((s) => s.songId)).toEqual([uid(2)]);
  });

  it("el texto del faltante dice qué enlaces faltan y no bloquea", () => {
    const [gap] = missingLinks([
      song(9, { youtubeUrl: null, spotifyUrl: null }),
    ]);
    expect(gap).toEqual({
      songId: uid(9),
      title: "Canción 9",
      youtube: true,
      spotify: true,
    });
    expect(linkGapText(gap)).toBe("Falta YouTube y Spotify");
  });

  it("el resumen de salida junta las dos listas y no bloquea compartir", () => {
    const songs = [
      song(1, { lyrics: " " }),
      song(2, { lyrics: null, youtubeUrl: null, spotifyUrl: null }),
      song(3),
    ];
    const summary = exitSummary(songs);
    expect(summary.lyrics.map((s) => s.songId)).toEqual([uid(1), uid(2)]);
    expect(summary.links.map((s) => s.songId)).toEqual([uid(2)]);
    // Compartir depende del permiso y del vivo, nunca de estas listas (S5).
    expect(shareAvailable({ canShare: true, locked: false })).toBe(true);
    // Lo que falta no cambia el permiso de compartir: no se cuela en la vista.
    const withGaps = { canShare: true, locked: false, ...summary };
    expect(shareAvailable(withGaps)).toBe(true);
    expect(shareAvailable({ canShare: true, locked: true })).toBe(false);
    expect(shareAvailable({ canShare: false, locked: false })).toBe(false);
  });
});

describe("voces: de una a tres por canción", () => {
  it("suma hasta tres y la cuarta no entra", () => {
    let voices: string[] = [];
    for (const person of [uid(1), uid(2), uid(3)])
      voices = addVoice(voices, person);
    expect(voices).toEqual([uid(1), uid(2), uid(3)]);
    expect(MAX_LEAD_VOICES).toBe(3);
    expect(addVoice(voices, uid(4))).toEqual([uid(1), uid(2), uid(3)]);
    expect(voicesFull(voices)).toBe(true);
    expect(voicesFull(voices.slice(0, 2))).toBe(false);
  });

  it("no repite una persona ni acepta una voz vacía", () => {
    expect(addVoice([uid(1)], uid(1))).toEqual([uid(1)]);
    expect(addVoice([uid(1)], "")).toEqual([uid(1)]);
    expect(addVoice([uid(1), uid(2)], "")).toEqual([uid(1), uid(2)]);
    expect(new Set(addVoice([uid(1), uid(2)], uid(3))).size).toBe(3);
  });

  it("quitar deja el resto en orden", () => {
    expect(removeVoice([uid(1), uid(2), uid(3)], uid(2))).toEqual([
      uid(1),
      uid(3),
    ]);
    expect(removeVoice([uid(1)], uid(9))).toEqual([uid(1)]);
  });

  it("las personas para elegir son el equipo del día y, sin equipo, Música", () => {
    const day = worshipDay.parse({
      canWrite: true,
      team: [
        { personId: uid(1), name: "Ana Martínez", leads: true },
        { personId: uid(2), name: null, leads: false },
      ],
      candidates: [
        { personId: uid(1), name: "Ana Martínez" },
        { personId: uid(2), name: null },
        { personId: uid(3), name: "Carla Gómez" },
      ],
      note: null,
    });
    expect(voiceOptions(day).map((p) => p.personId)).toEqual([uid(1), uid(2)]);
    expect(voiceOptions({ ...day, team: [] }).map((p) => p.personId)).toEqual([
      uid(1),
      uid(2),
      uid(3),
    ]);
  });

  it("lee las voces guardadas por canción, sin romper con datos raros", () => {
    const parsed = parseSongLeadVoices([
      {
        songId: uid(1),
        leads: [
          { personId: uid(2), name: "Tomás Benítez" },
          { personId: uid(3), name: null },
        ],
      },
    ]);
    expect(parsed[uid(1)]).toEqual([
      { personId: uid(2), name: "Tomás Benítez" },
      { personId: uid(3), name: null },
    ]);
    // Una canción sin voces simplemente no tiene entrada.
    expect(parsed[uid(9)] ?? []).toEqual([]);
    // Cuatro voces no es una lectura válida: se descarta esa canción entera.
    expect(
      parseSongLeadVoices([
        {
          songId: uid(1),
          leads: [uid(2), uid(3), uid(4), uid(5)].map((personId) => ({
            personId,
            name: null,
          })),
        },
      ]),
    ).toEqual({});
    expect(parseSongLeadVoices(null)).toEqual({});
  });
});

describe("equipo del día y quién lidera: opcional", () => {
  it("sin nadie elegido la pantalla funciona y queda pendiente", () => {
    const empty = parseWorshipDay({
      canWrite: true,
      team: [],
      candidates: [{ personId: uid(1), name: "Ana Martínez" }],
      note: null,
    });
    expect(teamOfDay(empty)).toEqual({
      people: [],
      leader: null,
      pending: true,
    });
  });

  it("con equipo y líder devuelve las personas en orden y quién lidera", () => {
    const day = parseWorshipDay({
      canWrite: true,
      team: [
        { personId: uid(2), name: null, leads: false },
        { personId: uid(1), name: "Ana Martínez", leads: true },
      ],
      candidates: [],
      note: "Falta la letra de la 2.",
    });
    expect(teamOfDay(day)).toEqual({
      people: [uid(2), uid(1)],
      leader: uid(1),
      pending: false,
    });
  });

  it("una lectura que no llega no rompe la pantalla ni inventa datos", () => {
    for (const value of [null, undefined, {}, "error", { team: "no" }])
      expect(parseWorshipDay(value)).toEqual({
        canWrite: false,
        team: [],
        candidates: [],
        note: null,
      });
  });

  it("la nota no bloquea: es texto libre y se recorta", () => {
    const long = "a".repeat(400);
    const day = parseWorshipDay({ canWrite: true, note: long });
    expect(day.note).toBe(long);
    expect(parseWorshipDay({ canWrite: true, note: "" }).note).toBeNull();
    expect(parseWorshipDay({ canWrite: true, note: "   " }).note).toBeNull();
  });
});

import {
  addVoiceSlot,
  MAX_LEAD_VOICES as MAX_VOICES,
} from "@/lib/music/worship";

describe("addVoiceSlot («+ Otra voz»)", () => {
  it("adds an empty slot, up to the maximum", () => {
    let slots: string[] = [];
    for (let i = 0; i < MAX_VOICES + 2; i++) {
      slots = addVoiceSlot(slots);
      slots = slots.map((slot, at) => slot || `p${at}`);
    }
    expect(slots).toHaveLength(MAX_VOICES);
    expect(addVoiceSlot([])).toEqual([""]);
  });
  it("does not add a slot while another one is still empty", () => {
    expect(addVoiceSlot(["a", ""])).toEqual(["a", ""]);
  });
  it("keeps addVoice dropping empty and duplicate ids", () => {
    expect(addVoice(["a"], "")).toEqual(["a"]);
    expect(addVoice(["a"], "a")).toEqual(["a"]);
  });
});

describe("proposedDayTeam (from the Música posts)", () => {
  const music = uid(90);
  const post = (
    person: number | null,
    status: "pending" | "confirmed" | "unavailable" | "unsure" = "pending",
  ) => ({
    assignment: person ? { personId: uid(person), status } : null,
  });
  const staffing = (...positions: ReturnType<typeof post>[]) => ({
    teams: [
      { id: uid(91), positions: [post(4, "confirmed")] },
      { id: music, positions },
    ],
  });
  const day = (extra: Record<string, unknown> = {}) =>
    parseWorshipDay({
      canWrite: true,
      team: [],
      candidates: [1, 2, 3, 4].map((n) => ({ personId: uid(n), name: "X" })),
      ...extra,
    });

  it("proposes whoever has a post, confirmed or not, once and in order", () => {
    expect(
      proposedDayTeam(
        day(),
        staffing(
          post(2, "confirmed"),
          post(null),
          post(1),
          post(2),
          post(3, "unsure"),
        ),
        music,
      ),
    ).toEqual([uid(2), uid(1), uid(3)]);
  });
  it("leaves out who said «No puedo», other teams and who left Música", () => {
    expect(
      proposedDayTeam(
        day(),
        staffing(post(1, "unavailable"), post(7, "confirmed")),
        music,
      ),
    ).toEqual([]);
  });
  it("never proposes over a saved team, nor without a readable answer", () => {
    const saved = day({ team: [{ personId: uid(1), name: "X" }] });
    expect(proposedDayTeam(saved, staffing(post(2)), music)).toEqual([]);
    expect(proposedDayTeam(day(), null, music)).toEqual([]);
    expect(proposedDayTeam(day(), staffing(post(2)), null)).toEqual([]);
  });
});
