import Link from "next/link";
import { recursosHref } from "@/app/(interno)/recursos/tabs";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { isUuid } from "@/lib/is-uuid";
import { FlashToast } from "@/components/flash-toast";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmForm } from "@/components/confirm-form";
import { SongProviderIcon } from "@/components/song-provider-icon";
import { externalService } from "@/lib/media-links";
import { errorMessage, lockedText } from "@/lib/music/errors";
import {
  blockLinks,
  receivedPlaylist,
  repertoireView,
  type MusicView,
} from "@/lib/music/repertoire";
import { MeetingSongChart } from "@/components/songs/song-chart";
import { SONG_KEYS } from "@/lib/chords";
import {
  addLink,
  addSong,
  moveSong,
  removeLink,
  removeSong,
  savePlaylist,
  saveSongPrivate,
  shareRepertoire,
  undoRepertoire,
} from "./actions";
import { UndoCard } from "@/components/music/undo-card";
import { repertoireUndoOffer } from "@/lib/music/undo";
import { EmptyState } from "@/components/empty-state";
import { appPath } from "@/lib/app-path";
import { CopyLyricsButton } from "@/components/copy-lyrics-button";
import { SetlistHeader } from "@/components/music/setlist-header";
import { renderLoadProblem } from "@/components/load-state";
import { loadMeetingNav, type MeetingNav } from "@/lib/meeting-nav";
import { SongVoices } from "@/components/music/song-voices";
import { WorshipDayTeam } from "@/components/music/worship-day-team";
import { WorshipSummary } from "@/components/music/worship-summary";
import {
  parseSongLeadVoices,
  parseWorshipDay,
  voiceChoices,
} from "@/lib/music/worship";
import { SongKeyQuick } from "@/components/music/song-key-quick";
import { SongRowSheet } from "@/components/music/song-row-sheet";
import { songRowDetail } from "@/lib/music/setlist-row";

const okText: Record<string, string> = {
  quitada: "Canción quitada.",
  movida: "Orden actualizado.",
  playlist: "Playlist guardada.",
  compartido: "Setlist compartido. Los otros equipos reciben un aviso.",
  enlace: "Enlace agregado.",
  "enlace-quitado": "Enlace quitado.",
  privado: "Nota interna guardada.",
  tono: "Tono guardado.",
  "tono-voces": "Tono y voces guardados.",
  equipo: "Equipo del día guardado.",
  "equipo-vacio":
    "Quedó sin equipo del día: es opcional y lo podés elegir cuando quieras.",
  voces: "Voces guardadas.",
  nota: "Aclaración guardada.",
  deshecho: "Se deshizo el último guardado: volvió la lista anterior.",
};
const tagText = {
  choir: "Coro",
  music: "Música",
  both: "Coro y Música",
} as const;

function Hidden({ id, version }: { id: string; version: number }) {
  return (
    <>
      <input type="hidden" name="meetingId" value={id} />
      <input type="hidden" name="expectedVersion" value={version} />
    </>
  );
}

export const metadata = { title: "Setlist" };

// The song cards are panels: .member-list would zero their padding.
const plainList = { listStyle: "none", padding: 0, margin: 0 } as const;

export default async function RepertoirePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    volver?: string;
    q?: string;
    ok?: string;
    error?: string;
    song?: string;
    block?: string;
  }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const query = await searchParams;
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const found = await a.client.rpc("get_repertoire", { p_meeting: id });
  const view = repertoireView.safeParse(found.data);
  // Read first: a refused save says why the meeting is locked.
  const navOutcome = await loadMeetingNav(id);
  const nav = navOutcome.kind === "loaded" ? navOutcome.data : null;
  const message = (
    <>
      {(query.ok === "agregada" || query.ok === "agregada-sin-letra") && (
        <FlashToast message="Canción agregada" />
      )}
      {query.ok === "agregada-sin-letra" && (
        <p className="notice" role="status">
          La canción no tiene letra cargada. Se agregó igual; Multimedia no
          tendrá qué proyectar hasta que Música la cargue.
        </p>
      )}
      {query.ok && query.ok !== "agregada" && okText[query.ok] && (
        <p className="notice" role="status">
          {okText[query.ok]}
        </p>
      )}
      {query.error && (
        <p className="notice" role="alert">
          {errorMessage(query.error, nav?.status)}
        </p>
      )}
    </>
  );
  if (found.error || !view.success)
    return (
      <>
        <h1>Setlist</h1>
        <p className="notice">No tenés acceso al setlist de esta reunión.</p>
      </>
    );
  const links = blockLinks.safeParse(
    (await a.client.rpc("list_block_links", { p_meeting: id })).data,
  );
  const linkRows = links.success ? links.data : [];
  const data = view.data;
  if (navOutcome.kind === "failure")
    return renderLoadProblem(navOutcome, false);

  const retry =
    query.error === "parcial" &&
    data.scope === "music" &&
    data.canWrite &&
    isUuid(query.song ?? "") &&
    isUuid(query.block ?? "") ? (
      <form action={addSong} className="editor-toolbar">
        <Hidden id={id} version={data.version} />
        <input type="hidden" name="songId" value={query.song} />
        <input type="hidden" name="blockKey" value={query.block} />
        <SubmitButton variant="outline">Reintentar agregar</SubmitButton>
      </form>
    ) : null;

  if (data.scope === "music")
    return (
      <>
        <MusicScreen
          id={id}
          data={data}
          q={(query.q ?? "").slice(0, 200)}
          links={linkRows}
          nav={nav}
          message={message}
          retry={retry}
          a={a}
        />
      </>
    );

  const items =
    data.scope === "shared" ? (data.shared?.items ?? []) : data.items;
  return (
    <>
      <SetlistHeader
        id={id}
        nav={nav}
        status={
          data.scope === "sound" || data.scope === "sound_stream"
            ? "Lo ves desde la carga"
            : data.scope === "multimedia"
              ? data.inPreparation
                ? "En preparación"
                : "Compartido"
              : data.shared
                ? `Compartido · versión ${data.shared.version}`
                : "Música todavía no lo compartió"
        }
      />
      {message}
      <ol className="stack" style={plainList}>
        {items.map((s) => (
          <li className="panel" key={s.songId}>
            <h2>{s.title}</h2>
            <p className="muted">
              {s.artist ?? ""}
              {"key" in s && s.key ? ` · Tono ${s.key}` : ""}
            </p>
            {"chords" in s && typeof s.chords === "string" && s.chords ? (
              <MeetingSongChart
                chords={s.chords}
                chordsKey={
                  "chordsKey" in s && typeof s.chordsKey === "string"
                    ? s.chordsKey
                    : null
                }
                meetingKey={
                  "key" in s && typeof s.key === "string" ? s.key : null
                }
              />
            ) : null}
            {"spotifyUrl" in s &&
            typeof s.spotifyUrl === "string" &&
            s.spotifyUrl ? (
              <p>
                <a
                  href={s.spotifyUrl}
                  rel="noreferrer noopener"
                  target="_blank"
                >
                  <SongProviderIcon provider="Spotify" />
                  Spotify
                </a>
              </p>
            ) : null}
            {"youtubeUrl" in s &&
            typeof s.youtubeUrl === "string" &&
            s.youtubeUrl ? (
              <p>
                <a
                  href={s.youtubeUrl}
                  rel="noreferrer noopener"
                  target="_blank"
                >
                  <SongProviderIcon provider="YouTube" />
                  YouTube
                </a>
              </p>
            ) : null}
            {s.lyrics && (
              <>
                <pre className="muted" style={{ whiteSpace: "pre-wrap" }}>
                  {s.lyrics}
                </pre>
                <CopyLyricsButton lyrics={s.lyrics} title={s.title} />
              </>
            )}
          </li>
        ))}
      </ol>
      {receivedPlaylist(data) && (
        <p>
          <a
            href={receivedPlaylist(data) ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir la playlist
          </a>
        </p>
      )}
    </>
  );
}

async function MusicScreen({
  id,
  data,
  q,
  links,
  nav,
  message,
  retry,
  a,
}: {
  id: string;
  data: MusicView;
  q: string;
  links: { id: string; blockKey: string; label: string; url: string }[];
  nav: MeetingNav | null;
  message: React.ReactNode;
  retry: React.ReactNode;
  a: Extract<Awaited<ReturnType<typeof requireAccess>>, { state: "approved" }>;
}) {
  const suggestions =
    q.length >= 2 && data.canWrite
      ? (((
          await a.client.rpc("suggest_library_songs", {
            p_org: a.orgId,
            p_query: q,
          })
        ).data ?? []) as {
          id: string;
          title: string;
          artist: string | null;
          area_tag: keyof typeof tagText;
        }[])
      : [];
  const editable = data.canWrite && !data.locked;
  // «Deshacer» el último guardado: la base lo bloquea con el vivo iniciado, y el
  // encabezado ya dice «Bloqueado: el vivo ya empezó».
  const undoOffer = editable ? await repertoireUndoOffer(a.client, id) : null;
  // Alabanza (S4): la carga en Música. El equipo del día y quién lidera son
  // opcionales; las voces se leen de lo que ya guardó T2 y los enlaces de la
  // biblioteca (solo Música los ve). Nada de esto agrega permisos ni mueve
  // letras a otra área.
  const [dayRaw, voicesRaw] = await Promise.all([
    a.client.rpc("get_worship_day", { p_meeting: id }),
    a.client.rpc("get_song_lead_voices", { p_meeting: id }),
  ]);
  const day = parseWorshipDay(dayRaw.data);
  const leads = parseSongLeadVoices(voicesRaw.data);
  type SongLinkRow = {
    id: string;
    youtube_url: string | null;
    spotify_url: string | null;
  };
  const linkRows: SongLinkRow[] =
    data.canWrite && data.items.length
      ? ((
          await a.client
            .from("songs")
            .select("id, youtube_url, spotify_url")
            .in(
              "id",
              data.items.map((item) => item.songId),
            )
        ).data ?? [])
      : [];
  const linkOf = new Map(linkRows.map((row) => [row.id, row]));
  const songLinks = (songId: string) =>
    (linkOf.get(songId)?.youtube_url ? 1 : 0) +
    (linkOf.get(songId)?.spotify_url ? 1 : 0);
  const summarySongs = data.items.map((song) => ({
    songId: song.songId,
    title: song.title,
    lyrics: song.lyrics,
    youtubeUrl: linkOf.get(song.songId)?.youtube_url ?? null,
    spotifyUrl: linkOf.get(song.songId)?.spotify_url ?? null,
  }));
  const blockSelect = (
    <label className="field">
      Actividad
      <select name="blockKey" required>
        {data.blocks.map((b) => (
          <option key={b.blockKey} value={b.blockKey}>
            {b.name}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <SetlistHeader
        id={id}
        nav={nav}
        status={
          data.locked
            ? lockedText(nav?.status)
            : data.sharedVersion
              ? `Compartido · versión ${data.sharedVersion}`
              : "Todavía sin compartir"
        }
      />
      {message}
      {retry}
      {undoOffer && (
        <UndoCard
          offer={undoOffer}
          action={undoRepertoire}
          fields={{ meetingId: id }}
        />
      )}
      <WorshipDayTeam meetingId={id} day={day} editable={editable} />
      <div className="stack repertoire-cards">
        {data.items.length > 0 && (
          <div className="song-list-head">
            <h2 className="section-heading">
              {data.items.length === 1
                ? "1 canción"
                : `${data.items.length} canciones`}
            </h2>
            {data.canWrite && (
              <span className="muted">
                {data.items.filter((item) => item.lyrics?.trim()).length} con
                letra ·{" "}
                {data.items.filter((item) => songLinks(item.songId) > 0).length}{" "}
                con enlaces
              </span>
            )}
          </div>
        )}
        {data.items.length > 0 && (
          <ol className="panel song-list" style={plainList}>
            {data.items.map((s, index) => {
              const row = songRowDetail(
                s.key,
                leads[s.songId] ?? [],
                editable && day.candidates.length > 0,
                !editable,
              );
              return (
                <li key={s.songId}>
                  <SongRowSheet
                    number={index + 1}
                    title={s.title}
                    detail={row.text}
                    voicePending={row.voicePending}
                    noLyrics={data.canWrite && !s.lyrics?.trim()}
                    trailing={
                      editable ? (
                        <SongKeyQuick
                          meetingId={id}
                          songId={s.songId}
                          title={s.title}
                          version={data.version}
                          currentKey={s.key ?? null}
                        />
                      ) : undefined
                    }
                    subtitle={
                      data.blocks.find((b) => b.blockKey === s.blockKey)
                        ?.name ?? "Actividad"
                    }
                  >
                    <div className="stack song-sheet">
                      <SongVoices
                        meetingId={id}
                        songId={s.songId}
                        title={s.title}
                        leads={leads[s.songId] ?? []}
                        options={voiceChoices(day, leads[s.songId] ?? [])}
                        editable={editable}
                        version={data.version}
                        currentKey={s.key ?? null}
                      />
                      <MeetingSongChart
                        chords={s.chords}
                        chordsKey={s.chordsKey}
                        meetingKey={s.key}
                      />
                      {s.lyrics ? (
                        <details>
                          <summary>Letra</summary>
                          <pre
                            className="muted"
                            style={{ whiteSpace: "pre-wrap" }}
                          >
                            {s.lyrics}
                          </pre>
                          <CopyLyricsButton lyrics={s.lyrics} title={s.title} />
                        </details>
                      ) : null}
                      {s.notes && (
                        <p className="muted">Nota interna: {s.notes}</p>
                      )}
                      {editable && (
                        <>
                          <details>
                            <summary>Nota interna</summary>
                            <form action={saveSongPrivate} className="stack">
                              <Hidden id={id} version={data.version} />
                              <input
                                type="hidden"
                                name="songId"
                                value={s.songId}
                              />
                              <p className="muted">
                                Solo Música la ve y vale para todas las
                                reuniones donde esté esta canción.
                              </p>
                              <label className="field">
                                Nota interna
                                <textarea
                                  name="notes"
                                  rows={3}
                                  maxLength={5000}
                                  defaultValue={s.notes ?? ""}
                                />
                              </label>
                              <SubmitButton variant="outline">
                                Guardar nota
                              </SubmitButton>
                            </form>
                            <p>
                              <Link
                                className="button button-outline"
                                href={recursosHref("canciones", {
                                  q: s.title,
                                  song: s.songId,
                                  ficha: "acordes",
                                })}
                              >
                                Editar acordes
                              </Link>
                            </p>
                          </details>
                          <div className="song-sheet-actions">
                            {(["up", "down"] as const).map((dir) => (
                              <form action={moveSong} key={dir}>
                                <Hidden id={id} version={data.version} />
                                <input
                                  type="hidden"
                                  name="songId"
                                  value={s.songId}
                                />
                                <input type="hidden" name="dir" value={dir} />
                                <SubmitButton
                                  variant="outline"
                                  disabled={
                                    (dir === "up" && index === 0) ||
                                    (dir === "down" &&
                                      index === data.items.length - 1)
                                  }
                                  aria-label={
                                    dir === "up"
                                      ? `Subir ${s.title}`
                                      : `Bajar ${s.title}`
                                  }
                                >
                                  {dir === "up" ? (
                                    <ArrowUp size={20} aria-hidden="true" />
                                  ) : (
                                    <ArrowDown size={20} aria-hidden="true" />
                                  )}
                                  {dir === "up" ? "Subir" : "Bajar"}
                                </SubmitButton>
                              </form>
                            ))}
                            <ConfirmForm
                              action={removeSong}
                              confirm={{
                                title: "¿Quitar la canción del setlist?",
                                description: `«${s.title}» se quita de esta reunión. Podés volver a agregarla.`,
                                confirmLabel: "Quitar canción",
                                destructive: true,
                              }}
                            >
                              <Hidden id={id} version={data.version} />
                              <input
                                type="hidden"
                                name="songId"
                                value={s.songId}
                              />
                              <SubmitButton
                                variant="outline"
                                className="menu-danger"
                              >
                                <Trash2 size={20} aria-hidden="true" />
                                Quitar canción
                              </SubmitButton>
                            </ConfirmForm>
                          </div>
                        </>
                      )}
                    </div>
                  </SongRowSheet>
                </li>
              );
            })}
          </ol>
        )}
        {!data.items.length && (
          <EmptyState
            title="Todavía no hay canciones en este setlist"
            hint={
              editable
                ? "Agregá la primera desde el buscador."
                : data.locked
                  ? "El setlist quedó bloqueado y ya no admite canciones."
                  : "Quien arma el setlist puede agregarlas."
            }
          />
        )}

        {editable && (
          <details
            className="add-song"
            id="add-song"
            open={q.length >= 2 || undefined}
          >
            <summary className="button button-outline">
              + Agregar canción
            </summary>
            <div className="panel stack">
              <form
                action={appPath(`/repertorio/${id}`)}
                className="editor-toolbar"
              >
                <label className="field">
                  Escribí el título para ver si ya está en la biblioteca
                  <input
                    type="search"
                    name="q"
                    enterKeyHint="search"
                    defaultValue={q}
                    maxLength={200}
                  />
                </label>
                <button className="button button-outline">Buscar</button>
              </form>
              {suggestions.map((s) => (
                <form action={addSong} className="editor-toolbar" key={s.id}>
                  <Hidden id={id} version={data.version} />
                  <input type="hidden" name="songId" value={s.id} />
                  <span>
                    {s.title}{" "}
                    <span className="muted">
                      · {s.artist ?? "Sin artista"} · {tagText[s.area_tag]}
                    </span>
                  </span>
                  {blockSelect}
                  <SubmitButton variant="outline">Agregar esta</SubmitButton>
                </form>
              ))}
              {q.length >= 2 && !suggestions.length && (
                <p className="muted">
                  No hay coincidencias: podés cargarla como nueva.
                </p>
              )}
              <details
                className="song-fold"
                open={q.length >= 2 && !suggestions.length}
              >
                <summary>¿No está? Cargarla nueva</summary>
                <form action={addSong} className="stack">
                  <Hidden id={id} version={data.version} />
                  <p className="muted">Queda en la biblioteca con tu nombre.</p>
                  <label className="field">
                    Título
                    <input
                      name="title"
                      defaultValue={q}
                      required
                      maxLength={200}
                    />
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
                  {blockSelect}
                  <label className="field">
                    Tono (opcional)
                    <select name="key" defaultValue="">
                      <option value="">Sin tono</option>
                      {SONG_KEYS.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </label>
                  <SubmitButton>Cargar y agregar</SubmitButton>
                </form>
              </details>
            </div>
          </details>
        )}

        {!editable && data.playlist && (
          <p>
            <a href={data.playlist} target="_blank" rel="noopener noreferrer">
              Abrir la playlist
            </a>
          </p>
        )}

        <details className="panel song-fold">
          <summary>
            <h2 id="links">Enlaces en las notas de la actividad</h2>
            <span className="muted">
              {links.length === 1 ? "1 enlace" : `${links.length} enlaces`}
            </span>
          </summary>
          <p className="muted">
            Se abren en su proveedor (Canva, Drive…). Crono no descarga ni
            cambia permisos.
          </p>
          <ul>
            {links.map((l) => (
              <li key={l.id}>
                <a href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.label}
                </a>
                <span className="muted"> · {externalService(l.url)}</span>
                <form action={removeLink} style={{ display: "inline" }}>
                  <Hidden id={id} version={data.version} />
                  <input type="hidden" name="linkId" value={l.id} />
                  <SubmitButton variant="outline">Quitar</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
          {data.canWrite && (
            <form action={addLink} className="stack">
              <Hidden id={id} version={data.version} />
              {blockSelect}
              <label className="field">
                Nombre
                <input name="label" required maxLength={80} />
              </label>
              <label className="field">
                Enlace
                <input name="url" type="url" required maxLength={2048} />
              </label>
              <SubmitButton variant="outline">Agregar enlace</SubmitButton>
            </form>
          )}
        </details>
        {/* Cierre de la carga: qué falta, la playlist y compartir, todo junto al
            final para que Música no termine sin compartir. */}
        <WorshipSummary
          meetingId={id}
          songs={summarySongs}
          note={day.note}
          editable={editable}
          linkData={data.canWrite}
        >
          {editable && (
            <form action={savePlaylist} className="stack">
              <Hidden id={id} version={data.version} />
              <label className="field">
                Playlist de Spotify o YouTube (opcional)
                <input
                  name="playlist"
                  type="url"
                  defaultValue={data.playlist ?? ""}
                  maxLength={2048}
                  placeholder="Pegá el enlace de la playlist"
                />
              </label>
              <SubmitButton variant="outline">Guardar playlist</SubmitButton>
            </form>
          )}
          {data.canShare && !data.locked && (
            <details className="page-help">
              <summary>Cómo funciona</summary>
              <p className="muted">
                Al compartir avisamos a Multimedia y al resto de la reunión. Lo
                que falte no lo frena. Los cifrados y las notas internas quedan
                en Música.
              </p>
            </details>
          )}
        </WorshipSummary>
        {data.canShare && !data.locked && (
          <form
            action={shareRepertoire}
            className="live-actionbar setlist-actionbar"
          >
            <Hidden id={id} version={data.version} />
            <SubmitButton>
              {data.sharedVersion
                ? "Volver a compartir setlist"
                : "Compartir setlist"}
            </SubmitButton>
          </form>
        )}
      </div>
    </>
  );
}
