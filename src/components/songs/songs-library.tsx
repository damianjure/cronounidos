import { KeepForm } from "@/components/keep-form";
import { cache } from "react";
import { SongSheet } from "@/components/songs/song-sheet";
import { SongDeskSetlist } from "@/components/songs/song-desk-setlist";
import { appPath } from "@/lib/app-path";
import { FlashToast } from "@/components/flash-toast";
import { SongAddedToast } from "@/components/songs/song-added-toast";
import { shortDateLabel } from "@/lib/date-label";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { songLinks } from "@/lib/media-links";
import { Check, Play, Plus, Search } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { errorText } from "@/lib/music/errors";
import {
  addLibrarySong,
  addSongToNextMeeting,
} from "@/app/(interno)/canciones/actions";
import { findNextMusicMeeting } from "@/lib/music/next-meeting";
import { argentinaDate } from "@/lib/schedule-list";
import { LyricsForm } from "@/components/songs/lyrics-form";
import { LyricsActions } from "@/components/lyrics-actions";
import { EmptyState } from "@/components/empty-state";
import { loadSongHistory } from "@/components/songs/song-history";
import { SongPlayed, SongsPlayed } from "@/components/songs/songs-played";
import { UndoCard } from "@/components/music/undo-card";
import { chordsUndoOffer, lyricsUndoOffer } from "@/lib/music/undo";
import { undoSongLyrics } from "@/app/(interno)/canciones/actions";
import { undoSongChords } from "@/app/(interno)/recursos/canciones-actions";
import {
  FICHA_TABS,
  TAG_TEXT,
  chordsSummary,
  fichaHref,
  fichaTab,
} from "@/components/songs/ficha";
import { FichaTabs } from "@/components/songs/ficha-tabs";
import { CatalogForm } from "@/components/catalog/catalog-form";
import { ConfirmForm } from "@/components/confirm-form";
import { deleteCatalogItem } from "@/app/(interno)/cronograma/contenidos/actions";
import { SongDetailsForm } from "@/components/songs/song-details-form";
import { SongMediaForm } from "@/components/songs/song-media-form";
import { SongChordsForm } from "@/components/songs/song-chords-form";
import { SongChart } from "@/components/songs/song-chart";
import { chartSections } from "@/lib/chords";
import { recursosHref } from "@/app/(interno)/recursos/tabs";
import { permissionRpc } from "@/lib/permission-rpc";

/** Canciones por pantalla (10/12/2026): páginas de 10 con «Anterior / Siguiente». */
const PAGE_SIZE = 10;
/** La base entrega de a 50 (`search_song_library`); la pantalla corta de a 10. */
const DB_PAGE = 50;

type GapsRow = {
  without_lyrics: number | string | null;
  without_links: number | string | null;
};

export type SongsQuery = {
  q?: string;
  page?: string;
  nuevo?: string;
  agregar?: string;
  etiqueta?: string;
  letra?: string;
  enlaces?: string;
  interprete?: string;
  ok?: string;
  /** With `ok=agregada-reunion`: the meeting and the song «＋» put in it. */
  reunion?: string;
  agregada?: string;
  error?: string;
  /** With `error=uso`: the meetings that use the song. */
  donde?: string;
  /** La canción cuya ficha está abierta y qué pestaña de ella (7.4). */
  song?: string;
  ficha?: string;
};

/** Una vez por pedido: «Recursos» la pide junto con su propio permiso. */
export const loadSongPermissions = cache(async () => {
  const a = await requireAccess();
  if (a.state !== "approved") throw new Error("Unauthenticated");
  // Todos los permisos juntos: en fila eran cinco esperas.
  return Promise.all([
    permissionRpc(a.client, "has_permission", {
      p_org: a.orgId,
      p_permission: "read_content",
      p_team: null,
    }),
    // Every team Responsable reads the library too. A failed or missing answer
    // (migration pending) only leaves the general permission above.
    a.client.rpc("can_read_song_library", { p_org: a.orgId }),
    a.client.rpc("can_write_music", { p_org: a.orgId }),
    // Songs and lyrics are also Multimedia's to load; chords and meetings stay
    // behind `canWrite` (Música).
    a.client.rpc("can_write_library", { p_org: a.orgId }),
    // Removal belongs to the Música Responsable and Admin (songs delete policy).
    a.client.rpc("can_delete_song", { p_org: a.orgId }),
  ]);
});

/** Whether the library opens for this person; a failed read is not a refusal. */
export function readsSongLibrary([read, leads, music, library]: Awaited<
  ReturnType<typeof loadSongPermissions>
>) {
  return (
    Boolean(read.error) ||
    Boolean(read.data) ||
    leads.data === true ||
    Boolean(music.data) ||
    library.data === true
  );
}

/**
 * Pestaña «Canciones» de «Recursos»: la biblioteca de siempre y, en cada ficha
 * (7.3, tramo 1), letra, YouTube, Spotify, BPM e historial de reuniones. Lee con
 * las mismas funciones y permisos que la pantalla que reemplaza.
 */
export async function SongsLibrary({
  query,
  canEdit,
}: {
  query: SongsQuery;
  /** `can_edit_meetings`, ya preguntado por «Recursos»: no se repite. */
  canEdit: boolean;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const permissions = await loadSongPermissions();
  const [read, , music, library, remove] = permissions;
  const permissionError = read.error;
  const canWrite = music.data;
  const libraryWrite = library.data;
  const canDeleteSong = remove.data;
  if (permissionError)
    throw new Error("No se pudieron verificar los permisos de la biblioteca.");
  // La base solo deja escribir la biblioteca a Música, Multimedia y Admin:
  // coordinar reuniones no alcanza, y ofrecerlo terminaba en un error.
  const canLoad = Boolean(canWrite) || libraryWrite === true;
  const nuevo = (query.nuevo ?? "").slice(0, 200);
  const suggestions =
    canLoad && nuevo.trim().length >= 2
      ? (((
          await a.client.rpc("suggest_library_songs", {
            p_org: a.orgId,
            p_query: nuevo,
          })
        ).data ?? []) as {
          id: string;
          title: string;
          artist: string | null;
          area_tag: string;
        }[])
      : [];
  const addOpen =
    Boolean(nuevo) ||
    query.agregar === "1" ||
    // «En uso» is about deleting a song, not about this form.
    Boolean(query.error && query.error !== "uso");
  const addPanel = canLoad ? (
    <details className="panel add-song" open={addOpen || undefined}>
      <summary>+ Agregar</summary>
      <form className="editor-toolbar" action={appPath("/recursos")}>
        <input type="hidden" name="tab" value="canciones" />
        <label className="field">
          Escribí el título para ver si ya está
          <input
            type="search"
            name="nuevo"
            enterKeyHint="search"
            defaultValue={nuevo}
            maxLength={200}
          />
        </label>
        <button className="button button-outline">Ver coincidencias</button>
      </form>
      {suggestions.map((s) => (
        <p key={s.id} role="status">
          Ya existe: «{s.title}» · {TAG_TEXT[s.area_tag]}
        </p>
      ))}
      <KeepForm action={addLibrarySong} className="stack">
        <label className="field">
          Título
          <input name="title" required maxLength={200} defaultValue={nuevo} />
        </label>
        <label className="field">
          Artista (opcional)
          <input name="artist" maxLength={200} />
        </label>
        <label className="field">
          Etiqueta
          <select name="tag" defaultValue="music">
            <option value="music">Música</option>
            <option value="choir">Coro</option>
            <option value="both">Coro y Música</option>
          </select>
        </label>
        <SubmitButton>Agregar</SubmitButton>
      </KeepForm>
    </details>
  ) : null;
  const okMessage = !query.ok
    ? ""
    : query.ok === "letra-deshecha"
      ? "Letra deshecha"
      : query.ok === "cifrado-deshecho"
        ? "Cifrado deshecho"
        : query.ok === "letra"
          ? "Letra guardada"
          : query.ok === "cifrado"
            ? "Cifrado guardado"
            : query.ok === "bpm"
              ? "BPM guardado"
              : query.ok === "agregada-reunion"
                ? "Agregada a la reunión"
                : query.ok === "eliminada"
                  ? "Canción eliminada"
                  : query.ok === "ya-estaba"
                    ? "Esa canción ya estaba"
                    : "Canción agregada";
  const okDescription = !query.ok
    ? ""
    : query.ok === "letra-deshecha"
      ? "Volvió la versión anterior en todas las reuniones."
      : query.ok === "cifrado-deshecho"
        ? "Volvieron el cifrado y el tono anteriores."
        : query.ok === "letra"
          ? "Llega a todas las reuniones que usan la canción."
          : query.ok === "bpm"
            ? "El cifrado se puede cargar después."
            : query.ok === "cifrado"
              ? "Se guarda una sola vez para todas las reuniones: cada reunión elige su tono."
              : query.ok === "agregada-reunion"
                ? "Quedó en la primera actividad de música de la próxima reunión."
                : query.ok === "eliminada"
                  ? "Ya no está en la biblioteca."
                  : query.ok === "ya-estaba"
                    ? "No se agregó otra vez."
                    : "Quedó en la biblioteca.";
  const flash = (
    <>
      {query.ok && !query.song && !query.agregada && (
        <FlashToast message={okMessage} description={okDescription} />
      )}
      {query.error === "uso" && (
        <FlashToast
          tone="error"
          message="No se eliminó: está en uso"
          description={
            query.donde
              ? `Está en ${query.donde}.`
              : "Quitala primero de sus reuniones."
          }
        />
      )}
      {query.error && query.error !== "uso" && (
        <p className="notice" role="alert">
          {errorText[query.error] ?? errorText.datos}
        </p>
      )}
    </>
  );
  if (!readsSongLibrary(permissions))
    return (
      <>
        <h2>Canciones</h2>
        {flash}
        {addPanel}
        <p className="notice">
          Para Coordinación, Admin, Responsables, Música y Multimedia. Tus
          canciones están en cada reunión.
        </p>
      </>
    );
  const q = (query.q ?? "").slice(0, 200);
  const tag = ["music", "choir"].includes(query.etiqueta ?? "")
    ? query.etiqueta!
    : null;
  const lyricsFilter = ["con", "sin"].includes(query.letra ?? "")
    ? query.letra!
    : null;
  // «Sin enlaces»: canciones sin Spotify ni YouTube (el ▶ de la fila).
  const linksFilter = query.enlaces === "sin" ? "sin" : null;
  const artistFilter = (query.interprete ?? "").trim().slice(0, 200) || null;
  const filtering = Boolean(tag || lyricsFilter || linksFilter || artistFilter);
  const page = Math.max(
    1,
    Math.min(100000, Number.parseInt(query.page ?? "1", 10) || 1),
  );
  // The screen page lives inside one database page of 50 rows.
  const dbPage = Math.floor(((page - 1) * PAGE_SIZE) / DB_PAGE) + 1;
  const within = ((page - 1) * PAGE_SIZE) % DB_PAGE;
  const search = (withFilters: boolean) =>
    a.client.rpc("search_song_library", {
      p_org: a.orgId,
      p_query: q,
      p_page: dbPage,
      // Sent only when a filter is chosen, so a database without the filter
      // migration keeps answering the plain search. A song tagged «both»
      // belongs to Música and to Coro.
      ...(withFilters && tag ? { p_tags: [tag, "both"] } : {}),
      ...(withFilters && lyricsFilter
        ? { p_lyrics: lyricsFilter === "con" ? "with" : "without" }
        : {}),
      ...(withFilters && linksFilter ? { p_links: "without" } : {}),
      ...(withFilters && artistFilter ? { p_artist: artistFilter } : {}),
    });
  // «Agregar a una reunión»: solo quien escribe música, y solo si hay una
  // próxima reunión con música editable; un fallo oculta el botón.
  const nextMeetingRead = canWrite
    ? findNextMusicMeeting(a.client, argentinaDate())
    : null;
  // Se espera más abajo: un error de la búsqueda sale primero.
  nextMeetingRead?.catch(() => {});
  const [first, artistsRes, gapsRes] = await Promise.all([
    search(true),
    a.client.rpc("library_song_artists", { p_org: a.orgId }),
    // Los números de «Sin letra» y «Sin enlaces»; sin la migración, sin chips.
    a.client.rpc("library_song_gaps", { p_org: a.orgId }),
  ]);
  const gapsRow = (
    gapsRes.error ? null : ((gapsRes.data ?? []) as GapsRow[])[0]
  ) as GapsRow | null | undefined;
  const gaps = gapsRow
    ? {
        lyrics: Number(gapsRow.without_lyrics) || 0,
        links: Number(gapsRow.without_links) || 0,
      }
    : null;
  const artists = ((artistsRes.data ?? []) as { artist: string }[]).map(
    (r) => r.artist,
  );
  // Filters not available yet (migration pending): show the full list and say so.
  const tagUnavailable = filtering && Boolean(first.error);
  const { data: songs, error } = tagUnavailable ? await search(false) : first;
  if (error) throw new Error("No se pudo cargar la biblioteca de canciones.");
  const rows = (songs ?? []) as {
    id: string;
    title: string;
    artist: string | null;
    active: boolean;
    spotify_url: string | null;
    youtube_url: string | null;
    /** Matching songs across all pages; absent on a database without the column. */
    total?: number | string | null;
  }[];
  const dbRows = rows.slice(0, DB_PAGE);
  const filtered = dbRows.slice(within, within + PAGE_SIZE);
  const hasNext = within + PAGE_SIZE < dbRows.length || rows.length > DB_PAGE;
  const totalRaw = Number(rows[0]?.total);
  const total =
    Number.isFinite(totalRaw) && rows[0]?.total != null ? totalRaw : null;
  const firstShown = (page - 1) * PAGE_SIZE + 1;
  const openSong = filtered.find((song) => song.id === query.song)?.id;
  const openTab = openSong ? fichaTab(query) : null;
  const ids = filtered.map((s) => s.id);
  const [details, played, meta, secret] = await Promise.all([
    ids.length
      ? a.client.from("songs").select("id,bpm,lyrics_url,lyrics").in("id", ids)
      : Promise.resolve({ data: [], error: null }),
    // La de la canción abierta; las de la lista las pide `SongsPlayed`.
    openSong
      ? a.client.rpc("song_last_played", { p_org: a.orgId, p_ids: [openSong] })
      : Promise.resolve({ data: [], error: null }),
    ids.length
      ? a.client.rpc("library_song_meta", { p_org: a.orgId, p_ids: ids })
      : Promise.resolve({ data: [], error: null }),
    // Los acordes y su tono son de Música: la política de `song_private` deja
    // esta lectura vacía para las demás áreas, sin error. Si la migración de
    // 7.4 todavía no está, la ficha sigue sin la pestaña de acordes.
    openSong
      ? a.client
          .from("song_private")
          .select("song_id,chords,chords_key")
          .in("song_id", [openSong])
      : Promise.resolve({ data: [], error: null }),
  ]);
  const metaById = new Map(
    (
      (meta.data ?? []) as {
        id: string;
        area_tag: string;
        added_by_name: string | null;
      }[]
    ).map((row) => [row.id, row]),
  );
  if (details.error || played.error || meta.error)
    throw new Error("No se pudo cargar la biblioteca de canciones.");
  const extra = new Map(
    (
      (details.data ?? []) as {
        id: string;
        bpm: number | null;
        lyrics_url: string | null;
        lyrics: string | null;
      }[]
    ).map((row) => [row.id, row]),
  );
  // De la canción abierta se trae todo junto, así cambiar de pestaña no pide
  // nada más.
  const [history, nextMeeting, lyricsOffer, chordsOffer] = await Promise.all([
    openSong ? loadSongHistory(a.client, a.orgId, [openSong]) : null,
    nextMeetingRead,
    // «Deshacer» el último cambio: solo para la canción abierta.
    openSong && canLoad ? lyricsUndoOffer(a.client, a.orgId, openSong) : null,
    openSong && canWrite ? chordsUndoOffer(a.client, a.orgId, openSong) : null,
  ]);
  const addedTo =
    query.ok === "agregada-reunion" && nextMeeting?.id === query.reunion
      ? nextMeeting
      : null;
  // Once it is out again («Deshacer») there is nothing left to announce.
  const addedNotice = !query.agregada ? null : !addedTo ? (
    <FlashToast message={okMessage} description={okDescription} />
  ) : addedTo.songIds.has(query.agregada) ? (
    <SongAddedToast
      songId={query.agregada}
      meetingId={addedTo.id}
      meetingTitle={addedTo.title}
      version={addedTo.version}
    />
  ) : null;
  const privateById = new Map(
    (
      (secret.data ?? []) as {
        song_id: string;
        chords: string | null;
        chords_key: string | null;
      }[]
    ).map((row) => [row.song_id, row]),
  );
  const lastPlayed = new Map(
    ((played.data ?? []) as { song_id: string; last_played: string }[]).map(
      (row) => [row.song_id, row.last_played],
    ),
  );
  const filterParams = (over: {
    etiqueta?: string | null;
    letra?: string | null;
    enlaces?: string | null;
    interprete?: string | null;
  }) => {
    const f = {
      etiqueta: tag,
      letra: lyricsFilter,
      enlaces: linksFilter,
      interprete: artistFilter,
      ...over,
    };
    return {
      ...(q ? { q } : {}),
      ...(f.etiqueta ? { etiqueta: f.etiqueta } : {}),
      ...(f.letra ? { letra: f.letra } : {}),
      ...(f.enlaces ? { enlaces: f.enlaces } : {}),
      ...(f.interprete ? { interprete: f.interprete } : {}),
    };
  };
  const pageLink = (n: number) =>
    recursosHref("canciones", { ...filterParams({}), page: String(n) });
  const filterLink = (over: Parameters<typeof filterParams>[0]) =>
    recursosHref("canciones", filterParams(over));
  // Lo que la ficha conserva al cambiar de pestaña: la búsqueda, el filtro y la página.
  const fichaBase: Record<string, string> = {
    ...(q ? { q } : {}),
    ...filterParams({}),
    ...(page > 1 ? { page: String(page) } : {}),
  };
  const activeFilters = [
    tag ? (tag === "music" ? "Música" : "Coro") : null,
    lyricsFilter ? (lyricsFilter === "con" ? "Con letra" : "Sin letra") : null,
    linksFilter ? "Sin enlaces" : null,
    artistFilter,
  ].filter(Boolean) as string[];
  // El aviso de éxito va adentro: el toast queda tapado por la hoja.
  const sheetNotice = query.ok && !query.agregada && (
    <p className="notice" role="status">
      {addedTo
        ? `Agregada a «${addedTo.title}». Quedó en la primera actividad de música.`
        : `${okMessage}. ${okDescription}`}
    </p>
  );
  const rowOf = (s: (typeof filtered)[number]) => {
    const links = songLinks({
      spotifyUrl: s.spotify_url,
      youtubeUrl: s.youtube_url,
    });
    const lyrics = (extra.get(s.id)?.lyrics ?? "").trim();
    const bpm = extra.get(s.id)?.bpm;
    const addedBy = metaById.get(s.id)?.added_by_name;
    const played = lastPlayed.get(s.id);
    const chords = privateById.get(s.id)?.chords ?? null;
    const chordsKey = privateById.get(s.id)?.chords_key ?? null;
    const open = openSong === s.id;
    const tagText = TAG_TEXT[metaById.get(s.id)?.area_tag ?? ""];
    const summary = chordsSummary({ chordsKey, bpm });
    const media = {
      songId: s.id,
      bpm: bpm == null ? "" : String(bpm),
      spotifyUrl: s.spotify_url ?? "",
      youtubeUrl: s.youtube_url ?? "",
    };
    const externalChart = extra.get(s.id)?.lyrics_url;
    const uses = history?.get(s.id) ?? [];
    const keepFields = Object.fromEntries(
      Object.entries(fichaBase).map(([k, v]) => [`keep_${k}`, v]),
    );
    const lyricsForm = (initial: string) => (
      <LyricsForm
        songId={s.id}
        initial={initial}
        label="Guardar"
        keep={fichaBase}
      />
    );
    const chordsForm = (initial: string) => (
      <SongChordsForm
        songId={s.id}
        initial={initial}
        initialKey={chordsKey}
        label="Guardar"
        bpm={media.bpm}
        keep={fichaBase}
      />
    );
    // Solo la canción abierta arma sus paneles.
    const panels = open
      ? {
          letra: lyrics ? (
            <>
              <p className="lyrics-text">{extra.get(s.id)!.lyrics}</p>
              <LyricsActions
                lyrics={extra.get(s.id)!.lyrics!}
                title={s.title}
              />
              {lyricsOffer && (
                <UndoCard
                  offer={lyricsOffer}
                  action={undoSongLyrics}
                  fields={{ songId: s.id, ...keepFields }}
                  note="Se avisa a Multimedia."
                />
              )}
              {canLoad && (
                <details className="song-data">
                  <summary>Editar letra</summary>
                  {lyricsForm(extra.get(s.id)!.lyrics!)}
                </details>
              )}
            </>
          ) : canLoad ? (
            lyricsForm("")
          ) : (
            <p className="muted">Música tiene que cargarla.</p>
          ),
          acordes: (
            <>
              {/* Sin cifrado el BPM ya está en su campo: no se dice dos veces. */}
              {summary && (chords || !canWrite) && <p>{summary}</p>}
              {chords ? (
                <>
                  <SongChart sections={chartSections(chords)} notice={null} />
                  {chordsOffer && (
                    <UndoCard
                      offer={chordsOffer}
                      action={undoSongChords}
                      fields={{ songId: s.id, ...keepFields }}
                    />
                  )}
                  {canWrite && (
                    <details className="song-data">
                      <summary>Editar acordes y BPM</summary>
                      {chordsForm(chords)}
                    </details>
                  )}
                </>
              ) : canWrite ? (
                chordsForm("")
              ) : (
                <p className="muted">Los acordes son de Música.</p>
              )}
            </>
          ),
          link: (
            <>
              <div className="editor-toolbar">
                {links.map((l) => (
                  <a
                    key={l.label}
                    className="button button-outline"
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${l.label} (se abre en otra pestaña)`}
                  >
                    {l.label} ↗
                  </a>
                ))}
                {externalChart && (
                  <a
                    className="button button-outline"
                    href={externalChart}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Letra o acordes ↗
                  </a>
                )}
              </div>
              {!links.length && !externalChart && (
                <p className="muted">Todavía no hay links.</p>
              )}
              {/* Quien edita reuniones los cambia en «Editar canción». */}
              {Boolean(canWrite) &&
                !canEdit &&
                (links.length ? (
                  <details className="song-data">
                    <summary>Editar links</summary>
                    <SongMediaForm {...media} />
                  </details>
                ) : (
                  <SongMediaForm {...media} />
                ))}
            </>
          ),
          historial:
            uses.length > 0 ? (
              <ul
                className="song-history"
                aria-label={`Historial de «${s.title}»`}
              >
                {uses.map((use) => (
                  <li key={use.meetingId}>
                    <Link
                      href={`/cronograma/${use.meetingId}/ver?volver=canciones`}
                    >
                      {use.title}
                    </Link>{" "}
                    <span className="muted">· {shortDateLabel(use.date)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">
                Todavía no se usó en ninguna reunión publicada.
              </p>
            ),
        }
      : null;
    const subtitle = [
      s.artist ?? "Sin artista",
      bpm ? `${bpm} BPM` : "",
      tagText,
    ]
      .filter(Boolean)
      .join(" · ");
    function sheetOf() {
      return {
        id: s.id,
        title: s.title,
        subtitle: [
          subtitle,
          played ? `usada ${shortDateLabel(played)}` : "nunca usada",
        ].join(" · "),
        actions: (
          <>
            {links[0] && (
              <a
                className="button button-outline song-desk-listen"
                href={links[0].href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Escuchar «${s.title}» en ${links[0].label} (se abre en otra pestaña)`}
              >
                <Play size={18} aria-hidden="true" />
                Escuchar
              </a>
            )}
            {addButton(true)}
          </>
        ),
        body: (
          <>
            {sheetNotice}
            {nextMeeting?.songIds.has(s.id) && (
              <p className="song-add-meeting">
                <span className="st st-wrap">
                  Ya está en {nextMeeting.title}
                </span>
              </p>
            )}
            <FichaTabs
              key={s.id}
              label={`Ficha de «${s.title}»`}
              initial={openTab ?? "letra"}
              tabs={FICHA_TABS.map((name) => ({
                name,
                href: fichaHref(name, { song: s.id, ...fichaBase }),
                panel: panels![name],
              }))}
            />
            {addedBy && <p className="muted">La cargó {addedBy}</p>}
            {canLoad && (
              <details className="song-data">
                <summary>Editar canción</summary>
                {canEdit ? (
                  <CatalogForm
                    kind="songs"
                    series={[]}
                    people={[]}
                    item={{
                      id: s.id,
                      title: s.title,
                      artist: s.artist ?? "",
                      tag: metaById.get(s.id)?.area_tag ?? "music",
                      spotifyUrl: media.spotifyUrl,
                      youtubeUrl: media.youtubeUrl,
                      bpm: "",
                      lyricsUrl: externalChart ?? "",
                      active: s.active,
                      description: "",
                      seriesId: "",
                      preacherPersonId: "",
                      url: "",
                      resourceType: "link",
                      slidesUrl: "",
                      note: "",
                    }}
                  />
                ) : (
                  <SongDetailsForm
                    songId={s.id}
                    title={s.title}
                    artist={s.artist ?? ""}
                    tag={metaById.get(s.id)?.area_tag ?? "music"}
                  />
                )}
                {canDeleteSong === true && (
                  <ConfirmForm
                    action={deleteCatalogItem}
                    confirm={{
                      title: "¿Eliminar esta canción?",
                      description:
                        "Se borra de la biblioteca y no se puede deshacer.",
                      confirmLabel: "Eliminar",
                      destructive: true,
                    }}
                  >
                    <input type="hidden" name="kind" value="songs" />
                    <input type="hidden" name="id" value={s.id} />
                    <SubmitButton variant="danger">
                      Eliminar canción
                    </SubmitButton>
                  </ConfirmForm>
                )}
              </details>
            )}
          </>
        ),
      };
    }
    const addButton = (inSheet: boolean) =>
      nextMeeting &&
      !nextMeeting.songIds.has(s.id) && (
        <form action={addSongToNextMeeting} className="song-add-form">
          <input type="hidden" name="songId" value={s.id} />
          {inSheet && (
            <>
              <input type="hidden" name="volver" value="ficha" />
              {Object.entries(keepFields).map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value} />
              ))}
            </>
          )}
          {/* On a computer another song may be open beside the list: it stays. */}
          {!inSheet && openSong && (
            <>
              <input type="hidden" name="abierta" value={openSong} />
              {Object.entries(keepFields).map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value} />
              ))}
            </>
          )}
          <SubmitButton
            variant="ghost"
            className="song-add-plus"
            pendingText="…"
            aria-label={`Agregar “${s.title}” a ${nextMeeting.title}`}
            title={`Agregar “${s.title}” a ${nextMeeting.title}`}
          >
            <Plus size={18} aria-hidden="true" />
          </SubmitButton>
        </form>
      );
    const row = (
      <li className="song-row" key={s.id}>
        <Link
          className="song-summary"
          data-song-id={s.id}
          data-song-title={s.title}
          data-song-subtitle={subtitle}
          aria-expanded={open}
          aria-haspopup="dialog"
          prefetch={false}
          scroll={false}
          href={
            open
              ? recursosHref("canciones", fichaBase)
              : fichaHref("letra", { song: s.id, ...fichaBase })
          }
        >
          <span className="song-row-text">
            <strong>{s.title}</strong>
            <small>
              {s.artist ?? "Sin artista"}
              {bpm ? (
                <span className="song-bpm-part">
                  <span className="song-bpm-dot"> · </span>
                  <span className="song-bpm">{bpm} BPM</span>
                </span>
              ) : null}
              {/* Solo lo que falta, en gris; «usada el…» también está en la ficha. */}
              <SongPlayed id={s.id} />
              {!lyrics ? (
                <span className="song-missing"> · sin letra</span>
              ) : null}
              {!s.active ? " · inactiva" : null}
            </small>
          </span>
        </Link>
        {addButton(false)}
        {nextMeeting?.songIds.has(s.id) && (
          <span
            className="song-desk-in"
            title={`Ya está en ${nextMeeting.title}`}
          >
            <Check size={18} aria-hidden="true" />
            <span className="visually-hidden">
              Ya está en {nextMeeting.title}
            </span>
          </span>
        )}
        {links[0] && (
          <a
            className="song-play"
            href={links[0].href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Escuchar «${s.title}» en ${links[0].label} (se abre en otra pestaña)`}
          >
            <Play size={18} aria-hidden="true" />
          </a>
        )}
      </li>
    );
    return { row, sheet: open ? sheetOf() : null };
  };
  // Antes de dibujar: al recorrer las filas se arma la hoja abierta.
  const songRows = filtered.map(rowOf);
  return (
    <>
      {/* The tab already says «Canciones»: the heading stays for readers only. */}
      <h2 className="sr-only">Canciones</h2>
      {flash}
      {addedNotice}
      <div className="song-desk" data-setlist={nextMeeting ? "" : undefined}>
        <div className="song-desk-list">
          <div className="song-controls">
            <form
              className="song-search"
              role="search"
              action={appPath("/recursos")}
            >
              <input type="hidden" name="tab" value="canciones" />
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                name="q"
                enterKeyHint="search"
                defaultValue={q}
                maxLength={200}
                placeholder="Título o artista"
                aria-label="Buscar por título o artista"
              />
              {tag && <input type="hidden" name="etiqueta" value={tag} />}
              {lyricsFilter && (
                <input type="hidden" name="letra" value={lyricsFilter} />
              )}
              {linksFilter && (
                <input type="hidden" name="enlaces" value={linksFilter} />
              )}
              {artistFilter && (
                <input type="hidden" name="interprete" value={artistFilter} />
              )}
              <button className="sr-only">Buscar</button>
            </form>
            <details className="panel song-filters" open={filtering}>
              <summary>
                <h3>Filtros</h3>
                {activeFilters.length > 0 && (
                  <span className="song-filter-count">
                    {activeFilters.length}
                  </span>
                )}
              </summary>
              <p className="song-filter-label muted">Etiqueta</p>
              <nav className="filter-pills" aria-label="Filtrar por etiqueta">
                {(
                  [
                    [null, "Todas"],
                    ["music", "Música"],
                    ["choir", "Coro"],
                  ] as const
                ).map(([value, label]) => (
                  <Link
                    key={label}
                    href={filterLink({ etiqueta: value })}
                    aria-current={tag === value ? "page" : undefined}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
              <p className="song-filter-label muted">Letra</p>
              <nav className="filter-pills" aria-label="Filtrar por letra">
                {(
                  [
                    [null, "Todas"],
                    ["con", "Con letra"],
                    ["sin", "Sin letra"],
                  ] as const
                ).map(([value, label]) => (
                  <Link
                    key={label}
                    href={filterLink({ letra: value })}
                    aria-current={lyricsFilter === value ? "page" : undefined}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
              {artists.length > 0 && (
                <form
                  className="song-filter-artist"
                  action={appPath("/recursos")}
                  aria-label="Filtrar por intérprete"
                >
                  <input type="hidden" name="tab" value="canciones" />
                  {q && <input type="hidden" name="q" value={q} />}
                  {tag && <input type="hidden" name="etiqueta" value={tag} />}
                  {lyricsFilter && (
                    <input type="hidden" name="letra" value={lyricsFilter} />
                  )}
                  {linksFilter && (
                    <input type="hidden" name="enlaces" value={linksFilter} />
                  )}
                  <label htmlFor="song-artist">Intérprete</label>
                  <select
                    id="song-artist"
                    name="interprete"
                    defaultValue={artistFilter ?? ""}
                  >
                    <option value="">Todos</option>
                    {artists.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <button className="button button-outline">Aplicar</button>
                </form>
              )}
              {filtering && (
                <Link
                  className="button button-outline"
                  href={recursosHref("canciones", q ? { q } : {})}
                >
                  Limpiar filtros
                </Link>
              )}
            </details>
          </div>
          {gaps &&
            (gaps.lyrics > 0 ||
              gaps.links > 0 ||
              lyricsFilter === "sin" ||
              linksFilter) && (
              <nav className="filter-pills song-gaps" aria-label="Lo que falta">
                {(
                  [
                    ["Sin letra", gaps.lyrics, lyricsFilter === "sin", "letra"],
                    [
                      "Sin enlaces",
                      gaps.links,
                      linksFilter === "sin",
                      "enlaces",
                    ],
                  ] as const
                ).map(([label, count, active, param]) => (
                  <Link
                    key={param}
                    href={filterLink({ [param]: active ? null : "sin" })}
                    aria-current={active ? "page" : undefined}
                  >
                    {label} <strong>{count}</strong>
                  </Link>
                ))}
              </nav>
            )}
          {tagUnavailable && (
            <p className="notice" role="status">
              Los filtros todavía no están disponibles. Te mostramos todas las
              canciones.
            </p>
          )}
          {activeFilters.length > 0 && (
            <p className="song-filter-summary muted">
              {activeFilters.join(" · ")}
            </p>
          )}
          <div className="song-count-row">
            <strong>
              {total ?? filtered.length}{" "}
              {(total ?? filtered.length) === 1 ? "canción" : "canciones"}
            </strong>
            {addPanel}
          </div>
          {nextMeeting && (
            <p className="song-add-target">
              El «＋» agrega a {nextMeeting.title} ·{" "}
              <span className="song-nowrap">
                {shortDateLabel(nextMeeting.date)}.
              </span>{" "}
              <Link href={recursosHref("materiales", {})}>
                Agregar a otra reunión
              </Link>
            </p>
          )}
          <SongsPlayed ids={ids}>
            <ul className="song-list">{songRows.map((entry) => entry.row)}</ul>
          </SongsPlayed>
          {(page > 1 || hasNext) && (
            <nav
              aria-label="Páginas de canciones"
              className="editor-toolbar"
              style={{ justifyContent: "space-between", alignItems: "center" }}
            >
              {page > 1 ? (
                <Link
                  className="button button-outline"
                  href={pageLink(page - 1)}
                >
                  ← Anterior
                </Link>
              ) : (
                <span />
              )}
              <span className="muted">
                Página {page}
                {filtered.length > 0 &&
                  ` · ${firstShown}–${firstShown + filtered.length - 1}${total != null ? ` de ${total}` : ""}`}
              </span>
              {hasNext ? (
                <Link
                  className="button button-outline"
                  href={pageLink(page + 1)}
                >
                  Siguiente →
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
          {!filtered.length &&
            (q ? (
              <EmptyState
                title={`No encontramos “${q}”.${canLoad ? " ¿La agregás?" : ""}`}
                hint={
                  canLoad
                    ? undefined
                    : "Probá con otra búsqueda o pedí a Coordinación que la agregue."
                }
                action={
                  canLoad ? (
                    <Link
                      className="button button-outline"
                      href={recursosHref("canciones", { nuevo: q })}
                    >
                      Agregar “{q}”
                    </Link>
                  ) : undefined
                }
              />
            ) : filtering ? (
              <EmptyState
                title="Ninguna canción cumple esos filtros."
                hint="Probá con menos filtros."
              />
            ) : canLoad ? (
              <EmptyState
                title="Todavía no cargaste canciones"
                hint="Agregá las que usan en las reuniones y quedan listas para armar el setlist."
                action={
                  <Link
                    className="button button-primary"
                    href={recursosHref("canciones", { agregar: "1" })}
                  >
                    Agregar la primera canción
                  </Link>
                }
              />
            ) : (
              <EmptyState
                title="Todavía no hay canciones"
                hint="Cuando Coordinación cargue la primera, la vas a ver acá."
              />
            ))}
        </div>
        <SongSheet
          song={songRows.find((entry) => entry.sheet)?.sheet ?? null}
          closeHref={recursosHref("canciones", fichaBase)}
          firstHref={
            filtered[0] && !query.error && !addOpen
              ? fichaHref("letra", { song: filtered[0].id, ...fichaBase })
              : undefined
          }
        />
        {nextMeeting && (
          <SongDeskSetlist
            id={nextMeeting.id}
            title={nextMeeting.title}
            day={shortDateLabel(nextMeeting.date)}
            songs={nextMeeting.songs}
            open={openSong ?? null}
            other={recursosHref("materiales", {})}
          />
        )}
      </div>
    </>
  );
}
