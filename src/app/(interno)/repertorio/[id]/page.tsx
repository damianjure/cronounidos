import { isDbError } from "@/lib/db-errors";
import { RetryNotice } from "@/components/retry-notice";
import { KeepForm } from "@/components/keep-form";
import { SideForm } from "@/components/side-form";
import Link from "next/link";
import { recursosHref } from "@/app/(interno)/recursos/tabs";
import { ArrowDown, ArrowUp, Music, Trash2 } from "lucide-react";
import { isUuid } from "@/lib/is-uuid";
import { FlashToast } from "@/components/flash-toast";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmForm } from "@/components/confirm-form";
import { SongProviderIcon } from "@/components/song-provider-icon";
import { SongListen } from "@/components/music/song-listen";
import { externalService } from "@/lib/media-links";
import { errorMessage, lockedText } from "@/lib/music/errors";
import {
  blockLinks,
  playedIn,
  inPreparation,
  receivedPlaylist,
  repertoireView,
  type MusicView,
} from "@/lib/music/repertoire";
import { MeetingSongChart } from "@/components/songs/song-chart";
import {
  addLink,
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
import { CopyLyricsButton } from "@/components/copy-lyrics-button";
import { MeetingBack } from "@/components/meeting/meeting-back";
import { SetlistHeader } from "@/components/music/setlist-header";
import { renderLoadProblem } from "@/components/load-state";
import { loadMeetingNav, type MeetingNav } from "@/lib/meeting-nav";
import { SongVoices } from "@/components/music/song-voices";
import { GroupSongs } from "@/components/music/group-songs";
import { groupSongsView } from "@/lib/music/editor-setlist";
import { WorshipDayTeam } from "@/components/music/worship-day-team";
import { WorshipSummary } from "@/components/music/worship-summary";
import {
  parseSongLeadVoices,
  parseWorshipDay,
  proposedDayTeam,
  voiceChoices,
} from "@/lib/music/worship";
import { staffing } from "@/lib/staffing/model";
import { SongKeyQuick } from "@/components/music/song-key-quick";
import { AddSongsSheet } from "@/components/music/add-songs-sheet";
import { SongRowSheet } from "@/components/music/song-row-sheet";
import { songRowDetail, songRowShort } from "@/lib/music/setlist-row";

const okText: Record<string, string> = {
  quitada: "Canción quitada.",
  movida: "Orden actualizado.",
  playlist: "Playlist guardada.",
  compartido: "Setlist compartido. Los otros equipos reciben un aviso.",
  enlace: "Enlace agregado.",
  "enlace-quitado": "Enlace quitado.",
  privado: "Nota interna guardada.",
  tono: "Tono guardado.",
  "tono-voces": "Canción guardada.",
  equipo: "Equipo del día guardado.",
  "equipo-vacio":
    "Quedó sin equipo del día: es opcional y lo podés elegir cuando quieras.",
  voces: "Voces guardadas.",
  nota: "Aclaración guardada.",
  grupo: "Canción guardada.",
  "grupo-sin-letra": "Canción guardada. Falta la letra.",
  deshecho: "Se deshizo el último guardado: volvió la lista anterior.",
};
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
    ok?: string;
    error?: string;
  }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const query = await searchParams;
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  // Independent reads, one round.
  const [found, navOutcome, linksRaw, groupsRaw] = await Promise.all([
    a.client.rpc("get_repertoire", { p_meeting: id }),
    loadMeetingNav(id),
    a.client.rpc("list_block_links", { p_meeting: id }),
    a.client.rpc("get_group_songs", { p_meeting: id }),
  ]);
  const view = repertoireView.safeParse(found.data);
  // Read first: a refused save says why the meeting is locked.
  const nav = navOutcome.kind === "loaded" ? navOutcome.data : null;
  const message = (
    <>
      {query.ok === "letra" && <FlashToast message="Letra guardada" />}
      {query.ok && okText[query.ok] && (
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
        <MeetingBack
          id={id}
          volver={query.volver ?? (nav ? "reunion" : undefined)}
        />
        <h1>Setlist</h1>
        {isDbError(found.error, "forbidden") ? (
          <p className="notice">No tenés acceso al setlist de esta reunión.</p>
        ) : (
          <RetryNotice text="No se pudo cargar el setlist. Reintentá." />
        )}
      </>
    );
  const links = blockLinks.safeParse(linksRaw.data);
  const linkRows = links.success ? links.data : [];
  const data = view.data;
  const groups = (
    <GroupSongs
      meetingId={id}
      view={groupSongsView.safeParse(groupsRaw.data).data ?? null}
    />
  );
  if (navOutcome.kind === "failure")
    return renderLoadProblem(navOutcome, false);

  if (data.scope === "music")
    return (
      <>
        <MusicScreen
          id={id}
          data={data}
          links={linkRows}
          nav={nav}
          message={message}
          groups={groups}
          a={a}
        />
      </>
    );

  const preparation = inPreparation(data);
  const items =
    data.scope === "shared"
      ? ((preparation ?? data.shared)?.items ?? [])
      : data.items;
  // Sonido and Sonido Stream see the songs as Música loads them.
  const asLoaded = data.scope === "sound" || data.scope === "sound_stream";
  return (
    <>
      <SetlistHeader
        id={id}
        nav={nav}
        status={
          asLoaded
            ? "Lo ves desde la carga"
            : data.scope === "multimedia"
              ? data.inPreparation
                ? "En preparación"
                : "Compartido"
              : preparation
                ? "En preparación"
                : data.shared
                  ? `Compartido · versión ${data.shared.version}`
                  : "Música todavía no lo compartió"
        }
      />
      {message}
      {asLoaded && !items.length ? (
        <EmptyState
          framed
          icon={<Music size={26} />}
          title="Todavía no hay canciones"
          hint="Cuando Música las cargue, las ves acá."
        />
      ) : (
        <ol className="stack" style={plainList}>
          {items.map((s) => (
            <li className="panel" key={s.songId}>
              <h2>{s.title}</h2>
              <p className="muted">
                {[s.artist, "key" in s && s.key ? `Tono ${s.key}` : null]
                  .filter(Boolean)
                  .join(" · ")}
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
      )}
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
      {groups}
    </>
  );
}

/** «Alabanza», or «Alabanza · Cierre» when it is played in one part; with the
 *  other activity of the programme where the same song is played, if any. */
function activityOf(
  data: MusicView,
  song: { songId: string; blockKey: string; partKey?: string | null },
) {
  const block = data.blocks.find((b) => b.blockKey === song.blockKey);
  const part = block?.parts.find((p) => p.key === song.partKey);
  const also = data.blocks
    .filter(
      (b) =>
        b.blockKey !== song.blockKey &&
        playedIn(data.repeats, song.songId, song.blockKey, b.blockKey),
    )
    .map((b) => `también en ${b.name}`);
  return [block?.name ?? "Actividad", part?.title, ...also]
    .filter(Boolean)
    .join(" · ");
}

async function MusicScreen({
  id,
  data,
  links,
  nav,
  message,
  groups,
  a,
}: {
  id: string;
  data: MusicView;
  links: { id: string; blockKey: string; label: string; url: string }[];
  nav: MeetingNav | null;
  message: React.ReactNode;
  groups: React.ReactNode;
  a: Extract<Awaited<ReturnType<typeof requireAccess>>, { state: "approved" }>;
}) {
  const editable = data.canWrite && !data.locked;
  // «Deshacer» el último guardado: la base lo bloquea con el vivo iniciado, y el
  // encabezado ya dice «Bloqueado: el vivo ya empezó».
  // Alabanza (S4): la carga en Música. El equipo del día y quién lidera son
  // opcionales; las voces se leen de lo que ya guardó T2 y los enlaces de la
  // biblioteca (solo Música los ve). Nada de esto agrega permisos ni mueve
  // letras a otra área.
  const [undoOffer, dayRaw, voicesRaw, songRows] = await Promise.all([
    editable ? repertoireUndoOffer(a.client, id) : null,
    a.client.rpc("get_worship_day", { p_meeting: id }),
    a.client.rpc("get_song_lead_voices", { p_meeting: id }),
    // The database decides who reads them: all of Música does.
    data.items.length
      ? a.client
          .from("songs")
          .select("id, youtube_url, spotify_url")
          .in(
            "id",
            data.items.map((item) => item.songId),
          )
      : null,
  ]);
  const day = parseWorshipDay(dayRaw.data);
  const leads = parseSongLeadVoices(voicesRaw.data);
  // Without a saved team, the Música posts propose one. The same read as
  // Personas decides who sees them: anyone else is refused and gets no proposal.
  let proposed: string[] = [];
  if (editable && !day.team.length && day.candidates.length) {
    const [posts, music] = await Promise.all([
      a.client.rpc("get_meeting_staffing", { p_meeting: id }),
      a.client
        .from("teams")
        .select("id")
        .eq("org_id", a.orgId)
        .eq("area_key", "music")
        .eq("active", true)
        .maybeSingle(),
    ]);
    proposed = proposedDayTeam(
      day,
      staffing.safeParse(posts.data).data ?? null,
      music.data?.id ?? null,
    );
  }
  type SongLinkRow = {
    id: string;
    youtube_url: string | null;
    spotify_url: string | null;
  };
  const linkRows: SongLinkRow[] = songRows?.data ?? [];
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
      {undoOffer && (
        <UndoCard
          offer={undoOffer}
          action={undoRepertoire}
          fields={{ meetingId: id }}
        />
      )}
      <WorshipDayTeam
        meetingId={id}
        day={day}
        proposed={proposed}
        editable={editable}
      />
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
          <ol className="song-list setlist" style={plainList}>
            {data.items.map((s, index) => {
              const voices = leads[s.songId] ?? [];
              const canPick = editable && day.candidates.length > 0;
              const row = songRowDetail(s.key, voices, canPick, !editable);
              const spoken = songRowDetail(s.key, voices, canPick).text;
              return (
                <li key={s.songId}>
                  <SongRowSheet
                    number={index + 1}
                    title={s.title}
                    detail={row.text}
                    short={
                      editable ? songRowShort(s.key, voices, canPick) : spoken
                    }
                    spoken={spoken}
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
                    subtitle={activityOf(data, s)}
                  >
                    <div className="stack song-sheet">
                      <SongListen
                        spotifyUrl={linkOf.get(s.songId)?.spotify_url}
                        youtubeUrl={linkOf.get(s.songId)?.youtube_url}
                      />
                      <SongVoices
                        meetingId={id}
                        songId={s.songId}
                        leads={voices}
                        options={voiceChoices(day, voices)}
                        editable={editable}
                        version={data.version}
                        currentKey={s.key ?? null}
                        parts={
                          data.blocks.find((b) => b.blockKey === s.blockKey)
                            ?.parts
                        }
                        currentPart={s.partKey ?? null}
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
                          {data.canPrivate && (
                            <details>
                              <summary>Nota interna</summary>
                              <div className="stack-compact">
                                <SideForm
                                  action={saveSongPrivate}
                                  savedText={okText.privado}
                                  className="stack"
                                >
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
                                </SideForm>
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
                              </div>
                            </details>
                          )}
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
          <AddSongsSheet
            meetingId={id}
            version={data.version}
            blocks={data.blocks}
            items={data.items}
          />
        )}

        {!editable && data.playlist && (
          <p>
            <a href={data.playlist} target="_blank" rel="noopener noreferrer">
              Abrir la playlist
            </a>
          </p>
        )}

        {groups}
        <details className="panel song-fold">
          <summary>
            <h2 id="links">Enlaces en las notas de la actividad</h2>
            <span className="muted">
              {links.length === 1 ? "1 enlace" : `${links.length} enlaces`}
            </span>
          </summary>
          <p className="muted">
            Se abren en su proveedor (Canva, Drive…). Crono US no descarga ni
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
            <KeepForm action={addLink} className="stack">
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
            </KeepForm>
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
            <KeepForm action={savePlaylist} className="stack">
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
            </KeepForm>
          )}
          {data.canShare && !data.locked && (
            <details className="page-help">
              <summary>Cómo funciona</summary>
              <p className="muted">
                Al compartir avisamos a Multimedia y al resto de la reunión.
                Podés compartir aunque falten datos. Si quitás todas las
                canciones, volvé a compartir para actualizar la lista. Los
                cifrados y las notas internas quedan en Música.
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
