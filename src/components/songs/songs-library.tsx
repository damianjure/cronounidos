import { appPath } from "@/lib/app-path";
import { FlashToast } from "@/components/flash-toast";
import { shortDateLabel } from "@/lib/date-label";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { songLinks } from "@/lib/media-links";
import { Music, Play, Plus, Search } from "lucide-react";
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
import { UndoCard } from "@/components/music/undo-card";
import { chordsUndoOffer, lyricsUndoOffer } from "@/lib/music/undo";
import { undoSongLyrics } from "@/app/(interno)/canciones/actions";
import { undoSongChords } from "@/app/(interno)/recursos/canciones-actions";
import {
  FICHA_TABS,
  FICHA_TAB_LABEL,
  TAG_TEXT,
  fichaChips,
  fichaHref,
  fichaTab,
} from "@/components/songs/ficha";
import { CatalogForm } from "@/components/catalog/catalog-form";
import { ConfirmForm } from "@/components/confirm-form";
import { deleteCatalogItem } from "@/app/(interno)/cronograma/contenidos/actions";
import { SongDetailsForm } from "@/components/songs/song-details-form";
import { SongMediaForm } from "@/components/songs/song-media-form";
import { SongChordsForm } from "@/components/songs/song-chords-form";
import { SongChart } from "@/components/songs/song-chart";
import { chartSections } from "@/lib/chords";
import { recursosHref } from "@/app/(interno)/recursos/tabs";

/** Canciones por pantalla (10/12/2026): páginas de 10 con «Anterior / Siguiente». */
const PAGE_SIZE = 10;
/** La base entrega de a 50 (`search_song_library`); la pantalla corta de a 10. */
const DB_PAGE = 50;

export type SongsQuery = {
  q?: string;
  page?: string;
  nuevo?: string;
  agregar?: string;
  etiqueta?: string;
  letra?: string;
  interprete?: string;
  ok?: string;
  error?: string;
  /** La canción cuya ficha está abierta y qué pestaña de ella (7.4). */
  song?: string;
  ficha?: string;
};

/**
 * Pestaña «Canciones» de «Recursos»: la biblioteca de siempre y, en cada ficha
 * (7.3, tramo 1), letra, YouTube, Spotify, BPM e historial de reuniones. Lee con
 * las mismas funciones y permisos que la pantalla que reemplaza.
 */
export async function SongsLibrary({ query }: { query: SongsQuery }) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const { data: canRead, error: permissionError } = await a.client.rpc(
    "has_permission",
    { p_org: a.orgId, p_permission: "read_content", p_team: null },
  );
  if (permissionError)
    throw new Error("No se pudieron verificar los permisos de la biblioteca.");
  // Every team Responsable reads the library too. A failed or missing answer
  // (migration pending) only leaves the general permission above.
  const { data: leadsRead } = await a.client.rpc("can_read_song_library", {
    p_org: a.orgId,
  });
  const { data: canWrite } = await a.client.rpc("can_write_music", {
    p_org: a.orgId,
  });
  // Songs and lyrics are also Multimedia's to load; chords and meetings stay
  // behind `canWrite` (Música).
  const { data: libraryWrite } = await a.client.rpc("can_write_library", {
    p_org: a.orgId,
  });
  const canLoad = Boolean(canWrite) || libraryWrite === true;
  // The song's own data and its removal belong to who edits meetings, as when
  // they lived in the content catalog.
  const { data: canEdit, error: editError } = await a.client.rpc(
    "can_edit_meetings",
    { p_org: a.orgId },
  );
  const canAdd = canLoad || canEdit === true;
  // Removal belongs to the Música Responsable and Admin (songs delete policy).
  const { data: canDeleteSong } = await a.client.rpc("can_delete_song", {
    p_org: a.orgId,
  });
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
    Boolean(nuevo) || query.agregar === "1" || Boolean(query.error);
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
      <form action={addLibrarySong} className="stack">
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
      </form>
    </details>
  ) : canEdit === true ? (
    <details className="panel add-song" open={addOpen || undefined}>
      <summary>+ Agregar</summary>
      <CatalogForm kind="songs" series={[]} people={[]} />
    </details>
  ) : null;
  const flash = (
    <>
      {query.ok && (
        <FlashToast
          message={
            query.ok === "letra-deshecha"
              ? "Letra deshecha"
              : query.ok === "cifrado-deshecho"
                ? "Cifrado deshecho"
                : query.ok === "letra"
                  ? "Letra guardada"
                  : query.ok === "cifrado"
                    ? "Cifrado guardado"
                    : query.ok === "agregada-reunion"
                      ? "Agregada a la reunión"
                      : query.ok === "eliminada"
                        ? "Canción eliminada"
                        : "Canción agregada"
          }
          description={
            query.ok === "letra-deshecha"
              ? "Volvió la versión anterior en todas las reuniones."
              : query.ok === "cifrado-deshecho"
                ? "Volvieron el cifrado y el tono anteriores."
                : query.ok === "letra"
                  ? "Llega a todas las reuniones que usan la canción."
                  : query.ok === "cifrado"
                    ? "Se guarda una sola vez para todas las reuniones: cada reunión elige su tono."
                    : query.ok === "agregada-reunion"
                      ? "Quedó en el primer bloque de música de la próxima reunión."
                      : query.ok === "eliminada"
                        ? "Ya no está en la biblioteca."
                        : "Quedó en la biblioteca."
          }
        />
      )}
      {query.error && (
        <p className="notice" role="alert">
          {query.error === "uso"
            ? "La canción está en uso: quitala primero de sus reuniones."
            : (errorText[query.error] ?? errorText.datos)}
        </p>
      )}
    </>
  );
  if (!canRead && leadsRead !== true && !canLoad)
    return (
      <>
        <h2>Canciones</h2>
        {flash}
        {addPanel}
        <p className="notice">
          La biblioteca es para Coordinación, Admin y responsables de equipo.
          Las canciones de tus actividades se ven desde su cronograma.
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
  const artistFilter = (query.interprete ?? "").trim().slice(0, 200) || null;
  const filtering = Boolean(tag || lyricsFilter || artistFilter);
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
      ...(withFilters && artistFilter ? { p_artist: artistFilter } : {}),
    });
  const [first, artistsRes] = await Promise.all([
    search(true),
    a.client.rpc("library_song_artists", { p_org: a.orgId }),
  ]);
  const artists = ((artistsRes.data ?? []) as { artist: string }[]).map(
    (r) => r.artist,
  );
  // Filters not available yet (migration pending): show the full list and say so.
  const tagUnavailable = filtering && Boolean(first.error);
  const { data: songs, error } = tagUnavailable ? await search(false) : first;
  if (error || editError)
    throw new Error("No se pudo cargar la biblioteca de canciones.");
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
  const ids = filtered.map((s) => s.id);
  const [details, played, meta, secret] = await Promise.all([
    ids.length
      ? a.client.from("songs").select("id,bpm,lyrics_url,lyrics").in("id", ids)
      : Promise.resolve({ data: [], error: null }),
    ids.length
      ? a.client.rpc("song_last_played", { p_org: a.orgId, p_ids: ids })
      : Promise.resolve({ data: [], error: null }),
    ids.length
      ? a.client.rpc("library_song_meta", { p_org: a.orgId, p_ids: ids })
      : Promise.resolve({ data: [], error: null }),
    // Los acordes y su tono son de Música: la política de `song_private` deja
    // esta lectura vacía para las demás áreas, sin error. Si la migración de
    // 7.4 todavía no está, la ficha sigue sin la pestaña de acordes.
    ids.length
      ? a.client
          .from("song_private")
          .select("song_id,chords,chords_key")
          .in("song_id", ids)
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
  const history = await loadSongHistory(a.client, a.orgId, ids);
  // «Agregar a una reunión»: solo quien escribe música, y solo si hay una
  // próxima reunión con música editable; un fallo oculta el botón.
  const nextMeeting = canWrite
    ? await findNextMusicMeeting(a.client, argentinaDate())
    : null;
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
    interprete?: string | null;
  }) => {
    const f = {
      etiqueta: tag,
      letra: lyricsFilter,
      interprete: artistFilter,
      ...over,
    };
    return {
      ...(q ? { q } : {}),
      ...(f.etiqueta ? { etiqueta: f.etiqueta } : {}),
      ...(f.letra ? { letra: f.letra } : {}),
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
  // La ficha abierta (7.4): `?song=` elige la canción y `?ficha=` la pestaña.
  const openSong = filtered.some((s) => s.id === query.song)
    ? query.song
    : undefined;
  // «Deshacer» el último cambio: solo para la canción abierta y la pestaña que se ve.
  const openTab = openSong ? fichaTab(query) : null;
  const lyricsOffer =
    openSong && openTab === "letra" && canLoad
      ? await lyricsUndoOffer(a.client, a.orgId, openSong)
      : null;
  const chordsOffer =
    openSong && openTab === "acordes" && canWrite
      ? await chordsUndoOffer(a.client, a.orgId, openSong)
      : null;
  const activeFilters = [
    tag ? (tag === "music" ? "Música" : "Coro") : null,
    lyricsFilter ? (lyricsFilter === "con" ? "Con letra" : "Sin letra") : null,
    artistFilter,
  ].filter(Boolean) as string[];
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
    // Las pestañas solo cambian en la ficha abierta; las demás siguen en Letra.
    const tab = open ? fichaTab(query) : "letra";
    const chips = fichaChips({
      chordsKey,
      bpm,
      tag: metaById.get(s.id)?.area_tag,
    });
    const uses = history.get(s.id) ?? [];
    return (
      <li className="song-row" key={s.id}>
        <details open={open || undefined}>
          <summary>
            <span className="song-cover" aria-hidden="true">
              <Music size={20} />
            </span>
            <span className="song-row-text">
              <strong>{s.title}</strong>
              <small>
                {s.artist ?? "Sin artista"}
                {bpm ? (
                  <>
                    {" · "}
                    <span className="song-bpm">{bpm} BPM</span>
                  </>
                ) : null}
              </small>
              <small>
                {played ? `usada ${shortDateLabel(played)}` : "nunca usada"}
              </small>
              {(!s.active || !lyrics) && (
                <span className="song-flags">
                  {!s.active && <span className="pill">Inactiva</span>}
                  {!lyrics && (
                    <span className="pill" data-tone="pending">
                      Sin letra
                    </span>
                  )}
                </span>
              )}
            </span>
          </summary>
          <div className="song-open">
            {chips.length > 0 && (
              <p className="song-flags">
                {chips.map((chip) => (
                  <span className="pill" key={chip.label}>
                    {chip.label}: {chip.text}
                  </span>
                ))}
              </p>
            )}
            {nextMeeting?.songIds.has(s.id) && (
              <p className="song-add-meeting">
                <span className="pill">Ya está en {nextMeeting.title}</span>
              </p>
            )}
            <nav className="enlaces-tabs" aria-label={`Ficha de «${s.title}»`}>
              {FICHA_TABS.map((name) => (
                <Link
                  key={name}
                  href={fichaHref(name, {
                    song: s.id,
                    ...fichaBase,
                  })}
                  aria-current={tab === name ? "page" : undefined}
                >
                  {FICHA_TAB_LABEL[name]}
                </Link>
              ))}
            </nav>
            {tab === "letra" && (
              <>
                <p className="muted">
                  {addedBy ? `La cargó ${addedBy} · ` : ""}
                  {metaById.get(s.id)
                    ? TAG_TEXT[metaById.get(s.id)!.area_tag]
                    : ""}
                </p>
                {lyrics ? (
                  <>
                    <p className="lyrics-text">{extra.get(s.id)!.lyrics}</p>
                    <LyricsActions
                      lyrics={extra.get(s.id)!.lyrics!}
                      title={s.title}
                    />
                    {open && lyricsOffer && (
                      <UndoCard
                        offer={lyricsOffer}
                        action={undoSongLyrics}
                        fields={{
                          songId: s.id,
                          ...Object.fromEntries(
                            Object.entries(fichaBase).map(([k, v]) => [
                              `keep_${k}`,
                              v,
                            ]),
                          ),
                        }}
                        note="Vuelve la letra anterior en todas las reuniones y se avisa a Multimedia."
                      />
                    )}
                    {canLoad && (
                      <LyricsForm
                        songId={s.id}
                        initial={extra.get(s.id)!.lyrics!}
                        label="Editar letra"
                        keep={fichaBase}
                      />
                    )}
                  </>
                ) : canLoad ? (
                  <LyricsForm
                    songId={s.id}
                    initial=""
                    label="Guardar letra"
                    keep={fichaBase}
                  />
                ) : (
                  <p className="muted">Música tiene que cargarla.</p>
                )}
              </>
            )}
            {tab === "acordes" && (
              <>
                {chords ? (
                  <>
                    <SongChart sections={chartSections(chords)} notice={null} />
                    <p className="muted">
                      Se guarda una sola vez para todas las reuniones; en cada
                      reunión se elige el tono.
                    </p>
                    {open && chordsOffer && (
                      <UndoCard
                        offer={chordsOffer}
                        action={undoSongChords}
                        fields={{ songId: s.id }}
                        note="Vuelven el cifrado y el tono anteriores en todas las reuniones."
                      />
                    )}
                    {canWrite && (
                      <SongChordsForm
                        songId={s.id}
                        initial={chords}
                        initialKey={chordsKey}
                        label="Editar cifrado"
                      />
                    )}
                  </>
                ) : canWrite ? (
                  <SongChordsForm
                    songId={s.id}
                    initial=""
                    initialKey={null}
                    label="Guardar cifrado"
                  />
                ) : (
                  <p className="muted">Los acordes son de Música.</p>
                )}
              </>
            )}
            {tab === "video" && (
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
                  {extra.get(s.id)?.lyrics_url && (
                    <a
                      className="button button-outline"
                      href={extra.get(s.id)!.lyrics_url!}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Acordes ↗
                    </a>
                  )}
                </div>
                {!links.length && !extra.get(s.id)?.lyrics_url && (
                  <p className="muted">
                    Música todavía no cargó un video ni un enlace.
                  </p>
                )}
              </>
            )}
            {tab === "historial" &&
              (uses.length > 0 ? (
                <section aria-label={`Historial de «${s.title}»`}>
                  <h3>Historial</h3>
                  <ul className="song-history">
                    {uses.map((use) => (
                      <li key={use.meetingId}>
                        <Link
                          href={`/cronograma/${use.meetingId}/ver?volver=canciones`}
                        >
                          {use.title}
                        </Link>{" "}
                        <span className="muted">
                          · {shortDateLabel(use.date)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : (
                <p className="muted">
                  Todavía no se usó en ninguna reunión publicada.
                </p>
              ))}
            {canEdit !== true && canLoad && (
              // Whoever loads songs fixes title and artist; Música also edits BPM
              // and links. Removal stays with who edits meetings.
              <details className="song-data">
                <summary>Datos de la canción</summary>
                <SongDetailsForm
                  songId={s.id}
                  title={s.title}
                  artist={s.artist ?? ""}
                />
                {Boolean(canWrite) && (
                  <SongMediaForm
                    songId={s.id}
                    bpm={bpm == null ? "" : String(bpm)}
                    spotifyUrl={s.spotify_url ?? ""}
                    youtubeUrl={s.youtube_url ?? ""}
                  />
                )}
              </details>
            )}
            {canEdit === true && (
              <details className="song-data">
                <summary>Datos de la canción</summary>
                <CatalogForm
                  kind="songs"
                  series={[]}
                  people={[]}
                  item={{
                    id: s.id,
                    title: s.title,
                    artist: s.artist ?? "",
                    spotifyUrl: s.spotify_url ?? "",
                    youtubeUrl: s.youtube_url ?? "",
                    bpm: bpm == null ? "" : String(bpm),
                    lyricsUrl: extra.get(s.id)?.lyrics_url ?? "",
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
                {canDeleteSong === true && (
                  <ConfirmForm
                    action={deleteCatalogItem}
                    confirm={{
                      title: "¿Eliminar esta canción?",
                      description:
                        "Se borra de la biblioteca y no se puede deshacer.",
                      confirmLabel: "Eliminar",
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
          </div>
        </details>
        {nextMeeting && !nextMeeting.songIds.has(s.id) && (
          <form action={addSongToNextMeeting} className="song-add-form">
            <input type="hidden" name="songId" value={s.id} />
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
  };
  return (
    <>
      {/* The tab already says «Canciones»: the heading stays for readers only. */}
      <h2 className="sr-only">Canciones</h2>
      {flash}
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
          {artistFilter && (
            <input type="hidden" name="interprete" value={artistFilter} />
          )}
          <button className="sr-only">Buscar</button>
        </form>
        <details className="panel song-filters" open={filtering}>
          <summary>
            <h3>Filtros</h3>
            {activeFilters.length > 0 && (
              <span className="song-filter-count">{activeFilters.length}</span>
            )}
          </summary>
          <p className="song-filter-label muted">Etiqueta</p>
          <nav className="folder-pills" aria-label="Filtrar por etiqueta">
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
          <nav className="folder-pills" aria-label="Filtrar por letra">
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
      {tagUnavailable && (
        <p className="notice" role="status">
          Los filtros todavía no están disponibles. Te mostramos todas las
          canciones.
        </p>
      )}
      {activeFilters.length > 0 && (
        <p className="song-filter-summary muted">{activeFilters.join(" · ")}</p>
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
          <Link href={recursosHref("materiales", {})}>Cambiar</Link>
        </p>
      )}
      <ul className="song-list">{filtered.map(rowOf)}</ul>
      {(page > 1 || hasNext) && (
        <nav
          aria-label="Páginas de canciones"
          className="editor-toolbar"
          style={{ justifyContent: "space-between", alignItems: "center" }}
        >
          {page > 1 ? (
            <Link className="button button-outline" href={pageLink(page - 1)}>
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
            <Link className="button button-outline" href={pageLink(page + 1)}>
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
            title={`No encontramos “${q}”.${canAdd ? " ¿La agregás?" : ""}`}
            hint={
              canAdd
                ? undefined
                : "Probá con otra búsqueda o pedí a Coordinación que la agregue."
            }
            action={
              canAdd ? (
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
        ) : canAdd ? (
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
    </>
  );
}
