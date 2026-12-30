import { z } from "zod";
import { chartSections, transposeChart, type ChartSection } from "@/lib/chords";

export type RepertoireEntry = {
  songId: string;
  blockKey: string;
  key: string | null;
  /** The part of the activity it is played in: null clears it, and without the
   *  field the stored one stays. */
  partKey?: string | null;
};

export const addItem = (list: RepertoireEntry[], entry: RepertoireEntry) =>
  list.some((x) => x.songId === entry.songId) ? list : [...list, entry];

/**
 * The activity the next song goes to: the one of the last song in the list, or
 * the only one there is. Otherwise none: guessing the first left songs in
 * «Previa», out of the Programa.
 */
export function proposedBlock(
  items: { blockKey: string }[],
  blocks: { blockKey: string }[],
) {
  const last = items.at(-1)?.blockKey;
  if (last && blocks.some((b) => b.blockKey === last)) return last;
  return blocks.length === 1 ? blocks[0].blockKey : "";
}

/** El tono que elige la reunión: uno por reunión y canción, no por bloque. */
export const setItemKey = (
  list: RepertoireEntry[],
  songId: string,
  key: string | null,
) =>
  list.some((x) => x.songId === songId)
    ? list.map((x) =>
        x.songId === songId ? { ...x, key: key?.trim() || null } : x,
      )
    : list;

/** The part of the activity where the song is played; null is the whole one. */
export const setItemPart = (
  list: RepertoireEntry[],
  songId: string,
  partKey: string | null,
) => list.map((x) => (x.songId === songId ? { ...x, partKey } : x));

export const removeItem = (list: RepertoireEntry[], songId: string) =>
  list.filter((x) => x.songId !== songId);

export function moveItem(
  list: RepertoireEntry[],
  songId: string,
  dir: "up" | "down",
) {
  const i = list.findIndex((x) => x.songId === songId);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

// Shape save_repertoire expects: the key is omitted when empty.
export const toSaveItems = (list: RepertoireEntry[]) =>
  list.map((x) => {
    const key = x.key?.trim();
    return {
      songId: x.songId,
      blockKey: x.blockKey,
      ...(key ? { key } : {}),
      ...(x.partKey === undefined ? {} : { partKey: x.partKey }),
    };
  });

const nullableText = z.string().nullable().optional();
/** The Setlist holds each song once: one the programme plays in two activities
 *  is kept in `blockKey` and shown in `alsoIn` too. */
const repeats = z
  .array(z.object({ songId: z.uuid(), blockKey: z.uuid(), alsoIn: z.uuid() }))
  .optional();
export type SongRepeat = NonNullable<z.infer<typeof repeats>>[number];
/** Whether a song the Setlist keeps in `kept` is played in `block`. */
export const playedIn = (
  list: SongRepeat[] | undefined,
  songId: string,
  kept: string,
  block: string,
) =>
  kept === block ||
  (list ?? []).some(
    (r) => r.songId === songId && r.blockKey === kept && r.alsoIn === block,
  );
const musicScope = z.object({
  scope: z.literal("music"),
  repeats,
  version: z.number().int().nonnegative(),
  playlist: nullableText,
  locked: z.boolean(),
  canWrite: z.boolean(),
  canShare: z.boolean(),
  /** Chords and internal notes: only Música, not who loads in its place. */
  canPrivate: z.boolean().default(true),
  programSongs: z.boolean().optional(),
  sharedVersion: z.number().nullable().optional(),
  sharedAt: nullableText,
  blocks: z.array(
    z.object({
      blockKey: z.uuid(),
      name: z.string(),
      parts: z
        .array(z.object({ key: z.string(), title: z.string() }))
        .default([]),
    }),
  ),
  items: z.array(
    z.object({
      songId: z.uuid(),
      title: z.string(),
      artist: nullableText,
      lyrics: nullableText,
      blockKey: z.uuid(),
      position: z.number(),
      key: nullableText,
      partKey: nullableText,
      chords: nullableText,
      // 7.4: el tono en que está escrito el cifrado (solo para quien ve el cifrado).
      chordsKey: nullableText,
      notes: nullableText,
    }),
  ),
});
const sharedItem = z.object({
  songId: z.uuid(),
  title: z.string(),
  artist: nullableText,
  lyrics: nullableText,
  blockKey: z.uuid(),
  position: z.number(),
  key: nullableText,
  partKey: nullableText,
});
const linkFields = { spotifyUrl: nullableText, youtubeUrl: nullableText };
const multimediaScope = z.object({
  scope: z.literal("multimedia"),
  repeats,
  playlist: nullableText,
  inPreparation: z.boolean(),
  items: z.array(sharedItem.omit({ key: true }).extend(linkFields)),
});
// Sonido y Sonido Stream ven las canciones desde la carga (E20 T5). Sonido suma
// los cifrados; las notas privadas de Música nunca llegan.
const soundItem = sharedItem.extend(linkFields);
const soundScope = z.object({
  scope: z.literal("sound"),
  repeats,
  playlist: nullableText,
  items: z.array(
    soundItem.extend({ chords: nullableText, chordsKey: nullableText }),
  ),
});
const soundStreamScope = z.object({
  scope: z.literal("sound_stream"),
  repeats,
  playlist: nullableText,
  items: z.array(soundItem),
});
const sharedScope = z.object({
  scope: z.literal("shared"),
  repeats,
  /** The Setlist was never saved: the songs of the programme still count. */
  programSongs: z.boolean().optional(),
  shared: z
    .object({
      version: z.number(),
      sharedAt: z.string(),
      playlist: nullableText,
      items: z.array(sharedItem),
    })
    .nullable(),
  /** Only for Coordinación, while the list differs from the shared copy. */
  preparation: z
    .object({ playlist: nullableText, items: z.array(soundItem) })
    .nullable()
    .optional(),
});
export const repertoireView = z.discriminatedUnion("scope", [
  musicScope,
  multimediaScope,
  soundScope,
  soundStreamScope,
  sharedScope,
]);
export type RepertoireView = z.infer<typeof repertoireView>;
export type MusicView = z.infer<typeof musicScope>;

// «3 canciones» for the index; null when the repertoire cannot be read.
// `songs` is null while a shared repertoire does not exist yet (`shared` false).
/** Un cifrado listo para dibujar: sus secciones y, si algo falló, qué se avisa. */
export type MeetingChart = { sections: ChartSection[]; notice: string | null };

/**
 * El cifrado de una canción en la reunión (7.4): los acordes se guardan una vez
 * en la canción con el tono en que están escritos y la reunión elige el tono, así
 * que acá solo se transporta. Si falta una de las dos puntas o el cifrado tiene
 * algo que no se entiende, se muestra como está y se dice por qué: nunca se
 * entrega un transporte inventado ni un cifrado a medias.
 */
export function meetingChart(
  chords: string | null | undefined,
  chordsKey: string | null | undefined,
  meetingKey: string | null | undefined,
): MeetingChart {
  if (!(chords ?? "").trim()) return { sections: [], notice: null };
  const chart = chords!;
  if (!(chordsKey ?? "").trim())
    return {
      sections: chartSections(chart),
      notice:
        "Falta el tono en que está escrito el cifrado: se muestra como está.",
    };
  const moved = transposeChart(chart, chordsKey, meetingKey);
  if (moved.ok) return { sections: chartSections(moved.chart), notice: null };
  const line = moved.line ? ` (línea ${moved.line})` : "";
  const notice =
    moved.reason === "invalid-chord"
      ? `El cifrado tiene un acorde que no reconocemos («${moved.token}»)${line}: se muestra como está.`
      : moved.reason === "brackets"
        ? `El cifrado tiene corchetes sin cerrar${line}: se muestra como está.`
        : "El tono guardado no es válido: el cifrado se muestra como está.";
  return { sections: chartSections(chart), notice };
}

export function songCountText(songs: number | null, shared: boolean | null) {
  if (shared === false) return "Setlist sin compartir";
  if (songs === null) return null;
  if (songs === 0) return "Sin canciones";
  return `${songs} ${songs === 1 ? "canción" : "canciones"}`;
}

export function songCountLabel(view: RepertoireView | null) {
  if (!view) return null;
  if (view.scope === "shared")
    return songCountText(
      view.shared ? view.shared.items.length : null,
      !!view.shared,
    );
  return songCountText(view.items.length, null);
}

export const materialCapabilities = z.object({
  canMark: z.boolean(),
  canLink: z.boolean(),
  canNoteAll: z.boolean(),
  noteBlocks: z.array(z.uuid()),
});

/** «2 actividades nuevas · 1 preparada»: what Multimedia still has to look at. */
export function materialStateText(
  view: {
    blocks: {
      blockKey: string;
      state: "new" | "prepared";
      songs: readonly unknown[];
      notes: readonly unknown[];
    }[];
  } | null,
  linkBlockKeys: readonly string[] = [],
): string | null {
  if (!view) return null;
  const linked = new Set(linkBlockKeys);
  const got = view.blocks.filter(
    (b) => b.songs.length > 0 || b.notes.length > 0 || linked.has(b.blockKey),
  );
  const fresh = got.filter((b) => b.state === "new").length;
  const done = got.length - fresh;
  const parts: string[] = [];
  if (fresh)
    parts.push(
      `${fresh} ${fresh === 1 ? "actividad nueva" : "actividades nuevas"}`,
    );
  if (done) parts.push(`${done} ${done === 1 ? "preparada" : "preparadas"}`);
  return parts.length ? parts.join(" · ") : null;
}

export const materialView = z.object({
  locked: z.boolean(),
  blocks: z.array(
    z.object({
      blockKey: z.uuid(),
      name: z.string(),
      state: z.enum(["new", "prepared"]),
      contentVersion: z.string().regex(/^[0-9a-f]{32}$/),
      preparedAt: nullableText,
      songs: z.array(
        z.object({ songId: z.uuid(), title: z.string(), lyrics: nullableText }),
      ),
      notes: z.array(
        z.object({
          id: z.uuid(),
          title: z.string(),
          lyrics: z.string(),
          byProduction: z.boolean(),
        }),
      ),
    }),
  ),
});
export const blockLinks = z.array(
  z.object({
    id: z.uuid(),
    blockKey: z.uuid(),
    area: z.string(),
    label: z.string(),
    url: z.string(),
  }),
);
/** Slides a message passes to Multimedia: only the link, never the message. */
export const messageSlides = z.array(
  z.object({
    blockKey: z.uuid(),
    name: z.string(),
    position: z.number(),
    url: z.string(),
  }),
);
/** Marked activity keys for the editor; null when the person may not mark. */
export const slidesMarks = z.array(z.uuid()).nullable();
export const requestList = z.array(
  z.object({
    id: z.uuid(),
    meetingId: z.uuid(),
    meetingTitle: z.string(),
    date: z.string(),
    body: z.string(),
    state: z.enum(["pending", "answered"]),
    /**
     * Why it is closed: a request of a post closes by itself when the post is
     * covered, or when its meeting passes or is cancelled.
     */
    outcome: z
      .enum(["pending", "answered", "covered", "past", "cancelled"])
      .optional(),
    /** It asks for a post: its card offers to choose who. */
    aboutPost: z.boolean().optional(),
    answer: nullableText,
    sender: nullableText,
    to: z.string(),
    answeredBy: nullableText,
    canAnswer: z.boolean(),
    /** The reader sent it. */
    mine: z.boolean().optional(),
    /** Nobody else of the addressed team could answer it. */
    alone: z.boolean().optional(),
  }),
);

// Revisión de Multimedia tras corregir una letra (E20 T7).
export const lyricsReviews = z.array(
  z.object({
    songId: z.uuid(),
    title: z.string(),
    status: z.enum(["pending", "reviewed"]),
    via: z.enum(["reviewed", "propresenter"]).nullable(),
    by: nullableText,
    at: nullableText,
    changedAt: z.string(),
  }),
);

// Lo que cambió en cada letra pendiente de revisión, y en cuántas reuniones más
// sigue pendiente la misma canción.
export const lyricsReviewChanges = z.array(
  z.object({
    songId: z.uuid(),
    previous: nullableText,
    current: nullableText,
    by: nullableText,
    at: nullableText,
    otherMeetings: z.number().int().nonnegative(),
  }),
);

/**
 * Playlist guardada que ve cada equipo que recibe el repertorio. Música la ve
 * (y edita) en su propia pantalla; el resto, acá.
 */
/** The list Coordinación reads before Música shares it. An empty one that was
 *  never shared says nothing yet. */
export function inPreparation(view: RepertoireView) {
  if (view.scope !== "shared" || !view.preparation) return null;
  return view.preparation.items.length || view.shared ? view.preparation : null;
}

export function receivedPlaylist(view: RepertoireView): string | null {
  if (view.scope === "shared")
    return (inPreparation(view) ?? view.shared)?.playlist ?? null;
  if (view.scope === "music") return null;
  return view.playlist ?? null;
}
