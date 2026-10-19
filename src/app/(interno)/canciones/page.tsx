import { appPath } from "@/lib/app-path";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { SongLinks } from "@/components/song-links";
export default async function Songs({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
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
  const [{ data: songs, error }, { data: canEdit, error: editError }, query] =
    await Promise.all([
      a.client
        .from("songs")
        .select("id,title,artist,active,spotify_url,youtube_url")
        .eq("org_id", a.orgId)
        .order("title")
        .limit(500),
      a.client.rpc("can_edit_meetings", { p_org: a.orgId }),
      searchParams,
    ]);
  if (error || editError)
    throw new Error("No se pudo cargar la biblioteca de canciones.");
  const q = (query.q ?? "").slice(0, 200),
    fold = (s: string) =>
      s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
  const filtered = (songs ?? []).filter((s) =>
    fold(`${s.title} ${s.artist ?? ""}`).includes(fold(q)),
  );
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
        Hasta 500 canciones visibles. El acceso a Spotify o YouTube depende de
        su disponibilidad y permisos.
      </p>
      <ul className="member-list">
        {filtered.map((s) => (
          <li className="panel" key={s.id}>
            <h2>{s.title}</h2>
            <p className="muted">
              {s.artist ?? "Sin artista indicado"} ·{" "}
              {s.active ? "Activa" : "Inactiva"}
            </p>
            <SongLinks spotifyUrl={s.spotify_url} youtubeUrl={s.youtube_url} />
            {!s.spotify_url && !s.youtube_url && (
              <p className="muted">Sin enlaces de referencia.</p>
            )}
          </li>
        ))}
      </ul>
      {!filtered.length && (
        <p className="empty">
          No hay canciones que coincidan. Probá otra búsqueda o pedí a
          planificación que agregue una.
        </p>
      )}
    </>
  );
}
