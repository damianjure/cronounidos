import { appPath } from "@/lib/app-path";
import { dateLabel } from "@/lib/date-label";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { SongLinks } from "@/components/song-links";
export default async function Songs({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const { data: canRead, error: permissionError } = await a.client.rpc(
    "has_permission",
    { p_org: a.orgId, p_permission: "read_content", p_team: null },
  );
  if (permissionError)
    throw new Error("No se pudieron verificar los permisos de la biblioteca.");
  if (!canRead)
    return (
      <>
        <h1>Biblioteca de canciones</h1>
        <p className="notice">
          Necesitás permiso de lectura de contenidos de la organización. Las
          canciones de tus actividades se consultan desde su cronograma según
          tus permisos.
        </p>
      </>
    );
  const query = await searchParams;
  const q = (query.q ?? "").slice(0, 200);
  const page = Math.max(
    1,
    Math.min(100000, Number.parseInt(query.page ?? "1", 10) || 1),
  );
  const [{ data: songs, error }, { data: canEdit, error: editError }] =
    await Promise.all([
      a.client.rpc("search_song_library", {
        p_org: a.orgId,
        p_query: q,
        p_page: page,
      }),
      a.client.rpc("can_edit_meetings", { p_org: a.orgId }),
    ]);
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
  const [details, played] = await Promise.all([
    ids.length
      ? a.client.from("songs").select("id,bpm,lyrics_url").in("id", ids)
      : Promise.resolve({ data: [], error: null }),
    a.client.rpc("song_last_played", { p_org: a.orgId }),
  ]);
  if (details.error || played.error)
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
    `/canciones?${new URLSearchParams({ q, page: String(n) })}`;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Biblioteca de canciones</h1>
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
      <form className="editor-toolbar" action={appPath("/canciones")}>
        <label className="field">
          Buscar canción o artista
          <input type="search" name="q" defaultValue={q} maxLength={200} />
        </label>
        <button className="button button-outline">Buscar</button>
      </form>
      <p className="muted">
        Página {page}, hasta 50 canciones por página. El acceso a Spotify o
        YouTube depende de su disponibilidad y permisos.
      </p>
      <ul className="member-list">
        {filtered.map((s) => (
          <li className="panel" key={s.id}>
            <h2>{s.title}</h2>
            <p className="muted">
              {s.artist ?? "Sin artista indicado"} ·{" "}
              {s.active ? "Activa" : "Inactiva"}
              {extra.get(s.id)?.bpm ? ` · ${extra.get(s.id)!.bpm} BPM` : ""}
            </p>
            <p className="muted">
              {lastPlayed.get(s.id)
                ? `Última vez: ${dateLabel(lastPlayed.get(s.id)!)}`
                : "Todavía no se cantó en un cronograma publicado."}
            </p>
            {extra.get(s.id)?.lyrics_url && (
              <p>
                <a
                  href={extra.get(s.id)!.lyrics_url!}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Letra o acordes
                </a>
              </p>
            )}
            <SongLinks spotifyUrl={s.spotify_url} youtubeUrl={s.youtube_url} />
            {!s.spotify_url && !s.youtube_url && (
              <p className="muted">Sin enlaces de referencia.</p>
            )}
          </li>
        ))}
      </ul>
      <nav aria-label="Páginas de canciones" className="toolbar">
        {page > 1 && <Link href={pageLink(page - 1)}>Anterior</Link>}
        {rows.length > 50 && <Link href={pageLink(page + 1)}>Siguiente</Link>}
      </nav>
      {!filtered.length && (
        <p className="empty">
          No hay canciones que coincidan. Probá otra búsqueda o pedí a
          planificación que agregue una.
        </p>
      )}
    </>
  );
}
