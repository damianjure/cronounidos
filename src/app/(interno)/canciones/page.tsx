import { appPath } from "@/lib/app-path";
import { FlashToast } from "@/components/flash-toast";
import { dateLabel } from "@/lib/date-label";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { songLinks } from "@/lib/media-links";
import { SubmitButton } from "@/components/submit-button";
import { errorText } from "@/lib/music/errors";
import { addLibrarySong } from "./actions";
import { EmptyState } from "@/components/empty-state";

const tagText: Record<string, string> = {
  choir: "Coro",
  music: "Música",
  both: "Coro y Música",
};
export const metadata = { title: "Biblioteca de canciones" };

export default async function Songs({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    page?: string;
    nuevo?: string;
    agregar?: string;
    etiqueta?: string;
    ok?: string;
    error?: string;
  }>;
}) {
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
  const query = await searchParams;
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
      <form className="editor-toolbar" action={appPath("/canciones")}>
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
          message="Canción agregada"
          description="Quedó en la biblioteca."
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
        <h1>Canciones</h1>
        {flash}
        {addPanel}
        <p className="notice">
          La biblioteca es para Producción, Admin y responsables de área. Las
          canciones de tus actividades se ven desde su cronograma.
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
      ? a.client.from("songs").select("id,bpm,lyrics_url").in("id", ids)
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
      }[]
    ).map((row) => [row.id, row]),
  );
  const lastPlayed = new Map(
    ((played.data ?? []) as { song_id: string; last_played: string }[]).map(
      (row) => [row.song_id, row.last_played],
    ),
  );
  const pageLink = (n: number) =>
    `/canciones?${new URLSearchParams({ q, page: String(n), ...(tag ? { etiqueta: tag } : {}) })}`;
  const tagLink = (value: string | null) =>
    `/canciones?${new URLSearchParams({ ...(q ? { q } : {}), ...(value ? { etiqueta: value } : {}) })}`;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Canciones</h1>
          <p className="muted">
            Versiones de referencia para música y multimedia. Los enlaces abren
            el proveedor; no importan audio.
          </p>
        </div>
        {canEdit && (
          <Link
            className="button button-outline"
            href="/cronograma/contenidos#songs"
          >
            Gestionar canciones
          </Link>
        )}
      </div>
      {flash}
      <form
        className="editor-toolbar"
        style={{ alignItems: "flex-end" }}
        action={appPath("/canciones")}
      >
        <label className="field" style={{ flex: "1 1 12rem" }}>
          Buscar por título o artista
          <input type="search" name="q" defaultValue={q} maxLength={200} />
        </label>
        {tag && <input type="hidden" name="etiqueta" value={tag} />}
        <button className="button button-outline">Buscar</button>
      </form>
      <nav
        className="editor-toolbar"
        style={{ marginBottom: "var(--space-4)" }}
        aria-label="Filtrar por etiqueta"
      >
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
            className={
              tag === value ? "button button-primary" : "button button-outline"
            }
            href={tagLink(value)}
            aria-current={tag === value ? "true" : undefined}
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
      <p className="muted">
        Página {page}, hasta 50 canciones por página. El acceso a Spotify o
        YouTube depende de su disponibilidad y permisos.
      </p>
      <ul
        className="stack"
        style={{ listStyle: "none", padding: 0, margin: 0 }}
      >
        {filtered.map((s) => (
          <li className="panel" key={s.id}>
            <h2>{s.title}</h2>
            <p className="muted">
              {s.artist ?? "Sin artista indicado"}
              {metaById.get(s.id)?.added_by_name
                ? ` · la cargó ${metaById.get(s.id)!.added_by_name}`
                : ""}
            </p>
            <div className="editor-toolbar">
              {metaById.get(s.id) && (
                <span className="pill">
                  {tagText[metaById.get(s.id)!.area_tag]}
                </span>
              )}
              {!s.active && <span className="pill">Inactiva</span>}
              {extra.get(s.id)?.bpm ? (
                <span className="pill">{extra.get(s.id)!.bpm} BPM</span>
              ) : null}
            </div>
            <p className="muted">
              {lastPlayed.get(s.id)
                ? `Última vez: ${dateLabel(lastPlayed.get(s.id)!)}`
                : "Todavía no se cantó en un cronograma publicado."}
            </p>
            <div className="editor-toolbar">
              {extra.get(s.id)?.lyrics_url && (
                <a
                  className="button button-outline"
                  href={extra.get(s.id)!.lyrics_url!}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Letra o acordes ↗
                </a>
              )}
              {songLinks({
                spotifyUrl: s.spotify_url,
                youtubeUrl: s.youtube_url,
              }).map((link) => (
                <a
                  className="button button-outline"
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {link.label} ↗
                </a>
              ))}
            </div>
            {!s.spotify_url &&
              !s.youtube_url &&
              !extra.get(s.id)?.lyrics_url && (
                <p className="muted">Sin enlaces de referencia.</p>
              )}
          </li>
        ))}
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
                : "Probá con otra búsqueda o pedí a planificación que la agregue."
            }
            action={
              canWrite ? (
                <Link
                  className="button button-outline"
                  href={`/canciones?${new URLSearchParams({ nuevo: q })}`}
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
                href="/canciones?agregar=1"
              >
                Agregar la primera canción
              </Link>
            }
          />
        ) : (
          <EmptyState
            title="Todavía no hay canciones"
            hint="Cuando planificación cargue la primera, la vas a ver acá."
          />
        ))}
    </>
  );
}
