import { appPath } from "@/lib/app-path";
import { FlashToast } from "@/components/flash-toast";
import { shortDateLabel } from "@/lib/date-label";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { songLinks } from "@/lib/media-links";
import { Music, Play, Search } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { errorText } from "@/lib/music/errors";
import { addLibrarySong } from "@/app/(interno)/canciones/actions";
import { LyricsForm } from "@/app/(interno)/canciones/lyrics-form";
import { CopyLyricsButton } from "@/components/copy-lyrics-button";
import { EmptyState } from "@/components/empty-state";
import { loadSongHistory } from "@/components/songs/song-history";
import { recursosHref } from "@/app/(interno)/recursos/tabs";

const tagText: Record<string, string> = {
  choir: "Coro",
  music: "Música",
  both: "Coro y Música",
};
export type SongsQuery = {
  q?: string;
  page?: string;
  nuevo?: string;
  agregar?: string;
  etiqueta?: string;
  ok?: string;
  error?: string;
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
  const { data: canWrite } = await a.client.rpc("can_write_music", {
    p_org: a.orgId,
  });
  const nuevo = (query.nuevo ?? "").slice(0, 200);
  const suggestions =
    canWrite && nuevo.trim().length >= 2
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
  const addPanel = canWrite ? (
    <details className="panel add-song" open={addOpen || undefined}>
      <summary>+ Agregar</summary>
      <form className="editor-toolbar" action={appPath("/recursos")}>
        <input type="hidden" name="tab" value="canciones" />
        <label className="field">
          Escribí el título para ver si ya está
          <input
            type="search"
            name="nuevo"
            defaultValue={nuevo}
            maxLength={200}
          />
        </label>
        <button className="button button-outline">Ver coincidencias</button>
      </form>
      {suggestions.map((s) => (
        <p key={s.id} role="status">
          Ya existe: «{s.title}» · {tagText[s.area_tag]}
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
  ) : null;
  const flash = (
    <>
      {query.ok && (
        <FlashToast
          message={query.ok === "letra" ? "Letra guardada" : "Canción agregada"}
          description={
            query.ok === "letra"
              ? "Llega a todas las reuniones que usan la canción."
              : "Quedó en la biblioteca."
          }
        />
      )}
      {query.error && (
        <p className="notice" role="alert">
          {errorText[query.error] ?? errorText.datos}
        </p>
      )}
    </>
  );
  if (!canRead && !canWrite)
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
  const tag = ["music", "choir", "both"].includes(query.etiqueta ?? "")
    ? query.etiqueta!
    : null;
  const page = Math.max(
    1,
    Math.min(100000, Number.parseInt(query.page ?? "1", 10) || 1),
  );
  const search = (withTag: boolean) =>
    a.client.rpc("search_song_library", {
      p_org: a.orgId,
      p_query: q,
      p_page: page,
      // Sent only when a tag is chosen, so a database without the tag-filter
      // migration keeps answering the plain search.
      ...(withTag && tag ? { p_tag: tag } : {}),
    });
  const [first, { data: canEdit, error: editError }] = await Promise.all([
    search(true),
    a.client.rpc("can_edit_meetings", { p_org: a.orgId }),
  ]);
  // Filter not available yet (migration pending): show the full list and say so.
  const tagUnavailable = Boolean(tag) && Boolean(first.error);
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
  }[];
  const filtered = rows.slice(0, 50);
  const ids = filtered.map((s) => s.id);
  const [details, played, meta] = await Promise.all([
    ids.length
      ? a.client.from("songs").select("id,bpm,lyrics_url,lyrics").in("id", ids)
      : Promise.resolve({ data: [], error: null }),
    ids.length
      ? a.client.rpc("song_last_played", { p_org: a.orgId, p_ids: ids })
      : Promise.resolve({ data: [], error: null }),
    ids.length
      ? a.client.rpc("library_song_meta", { p_org: a.orgId, p_ids: ids })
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
  const lastPlayed = new Map(
    ((played.data ?? []) as { song_id: string; last_played: string }[]).map(
      (row) => [row.song_id, row.last_played],
    ),
  );
  const pageLink = (n: number) =>
    recursosHref("canciones", {
      ...(q ? { q } : {}),
      page: String(n),
      ...(tag ? { etiqueta: tag } : {}),
    });
  const tagLink = (value: string | null) =>
    recursosHref("canciones", {
      ...(q ? { q } : {}),
      ...(value ? { etiqueta: value } : {}),
    });
  return (
    <>
      <div className="page-heading page-heading-row">
        <div>
          <h2>Canciones</h2>
        </div>
        {canEdit && (
          <Link
            className="button button-outline"
            href={`${recursosHref("contenidos")}#songs`}
          >
            Gestionar
          </Link>
        )}
      </div>
      {flash}
      <form className="song-search" role="search" action={appPath("/recursos")}>
        <input type="hidden" name="tab" value="canciones" />
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          name="q"
          defaultValue={q}
          maxLength={200}
          placeholder="Título o artista"
          aria-label="Buscar por título o artista"
        />
        {tag && <input type="hidden" name="etiqueta" value={tag} />}
        <button className="sr-only">Buscar</button>
      </form>
      <nav className="folder-pills" aria-label="Filtrar por etiqueta">
        {(
          [
            [null, "Todas"],
            ["music", "Música"],
            ["choir", "Coro"],
            ["both", "Coro y Música"],
          ] as const
        ).map(([value, label]) => (
          <Link
            key={label}
            href={tagLink(value)}
            aria-current={tag === value ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {tagUnavailable && (
        <p className="notice" role="status">
          El filtro por etiqueta todavía no está disponible. Te mostramos todas
          las canciones.
        </p>
      )}
      {addPanel}
      <ul className="song-list">
        {filtered.map((s) => {
          const links = songLinks({
            spotifyUrl: s.spotify_url,
            youtubeUrl: s.youtube_url,
          });
          const lyrics = (extra.get(s.id)?.lyrics ?? "").trim();
          const bpm = extra.get(s.id)?.bpm;
          const addedBy = metaById.get(s.id)?.added_by_name;
          const played = lastPlayed.get(s.id);
          return (
            <li className="song-row" key={s.id}>
              <details>
                <summary>
                  <span className="song-cover" aria-hidden="true">
                    <Music size={20} />
                  </span>
                  <span className="song-row-text">
                    <strong>{s.title}</strong>
                    <small>
                      {s.artist ?? "Sin artista"}
                      {bpm ? ` · ${bpm} BPM` : ""}
                      {played
                        ? ` · usada ${shortDateLabel(played)}`
                        : " · nunca"}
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
                  <p className="muted">
                    {addedBy ? `La cargó ${addedBy} · ` : ""}
                    {metaById.get(s.id)
                      ? tagText[metaById.get(s.id)!.area_tag]
                      : ""}
                  </p>
                  {(history.get(s.id)?.length ?? 0) > 0 && (
                    <section aria-label={`Historial de «${s.title}»`}>
                      <h3>Historial</h3>
                      <ul className="song-history">
                        {(history.get(s.id) ?? []).map((use) => (
                          <li key={use.meetingId}>
                            <Link href={`/cronograma/${use.meetingId}/ver`}>
                              {use.title}
                            </Link>{" "}
                            <span className="muted">
                              · {shortDateLabel(use.date)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                  {lyrics ? (
                    <>
                      <p className="lyrics-text">{extra.get(s.id)!.lyrics}</p>
                      <div className="editor-toolbar">
                        <CopyLyricsButton
                          lyrics={extra.get(s.id)!.lyrics!}
                          title={s.title}
                        />
                      </div>
                      {canWrite && (
                        <LyricsForm
                          songId={s.id}
                          initial={extra.get(s.id)!.lyrics!}
                          label="Editar letra"
                        />
                      )}
                    </>
                  ) : canWrite ? (
                    <LyricsForm
                      songId={s.id}
                      initial=""
                      label="Guardar letra"
                    />
                  ) : (
                    <p className="muted">Música tiene que cargarla.</p>
                  )}
                </div>
              </details>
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
        })}
      </ul>
      {(page > 1 || rows.length > 50) && (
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
            Página {page} · {(page - 1) * 50 + 1}–
            {(page - 1) * 50 + filtered.length}
          </span>
          {rows.length > 50 ? (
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
            title={`No encontramos “${q}”.${canWrite ? " ¿La agregás?" : ""}`}
            hint={
              canWrite
                ? undefined
                : "Probá con otra búsqueda o pedí a Coordinación que la agregue."
            }
            action={
              canWrite ? (
                <Link
                  className="button button-outline"
                  href={recursosHref("canciones", { nuevo: q })}
                >
                  Agregar “{q}”
                </Link>
              ) : undefined
            }
          />
        ) : canWrite ? (
          <EmptyState
            title="Todavía no cargaste canciones"
            hint="Agregá las que usan en las reuniones y quedan listas para armar el repertorio."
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
