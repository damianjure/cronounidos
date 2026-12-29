import { KeepForm } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import { UnsavedFields } from "@/components/ui/unsaved-fields";
import { saveGroupSong } from "@/app/(interno)/repertorio/[id]/actions";
import type { GroupSongsView } from "@/lib/music/editor-setlist";

/**
 * «Grupos y especiales» (owner, 29/12/2026): the song of a choir or a special
 * number, in one place. The Responsable of Música and the Coordinador load it,
 * and who sings it too, with an account. The database decides `canLoad`.
 * The lyrics may wait: «Falta la letra» stays until somebody loads them.
 */
export function GroupSongs({
  meetingId,
  view,
}: {
  meetingId: string;
  view: GroupSongsView | null;
}) {
  if (!view?.blocks.length) return null;
  const songs = view.blocks.flatMap((block) =>
    block.songs.map((song) => ({
      ...song,
      block,
      editable: block.canLoad && !view.locked,
    })),
  );
  const open = view.locked ? [] : view.blocks.filter((b) => b.canLoad);
  if (!songs.length && !open.length) return null;
  const missing = songs.filter((song) => !song.lyrics).length;
  const fields = (title = "", lyrics = "") => (
    <>
      <label className="field">
        Canción
        <input name="title" required maxLength={120} defaultValue={title} />
      </label>
      <label className="field">
        Letra (opcional)
        <textarea
          name="lyrics"
          rows={6}
          maxLength={20000}
          defaultValue={lyrics}
        />
      </label>
      <UnsavedFields description="La canción no se guardó." />
    </>
  );
  return (
    <details
      className="panel song-fold"
      id="grupos"
      open={missing > 0 || !view.watches}
    >
      <summary>
        <h2>Grupos y especiales</h2>
        <span className="muted">
          {missing
            ? `Falta la letra de ${missing}`
            : songs.length === 1
              ? "1 canción"
              : `${songs.length} canciones`}
        </span>
      </summary>
      <div className="stack-compact">
        {songs.length > 0 && (
          <div className="fold-list song-rows">
            {songs.map((song) => (
              <details className="fold-row" key={song.id}>
                <summary>
                  <strong>{song.title}</strong>
                  <small>
                    {song.block.name}
                    {!song.lyrics && " · Falta la letra"}
                  </small>
                </summary>
                {song.editable ? (
                  <KeepForm action={saveGroupSong} className="stack">
                    <input type="hidden" name="meetingId" value={meetingId} />
                    <input type="hidden" name="noteId" value={song.id} />
                    <input type="hidden" name="version" value={song.version} />
                    {fields(song.title, song.lyrics)}
                    <SubmitButton variant="outline">Guardar</SubmitButton>
                  </KeepForm>
                ) : (
                  <p className="lyrics-text">
                    {song.lyrics || "Sin letra todavía."}
                  </p>
                )}
              </details>
            ))}
          </div>
        )}
        {open.length > 0 && (
          <div className="fold-list song-rows">
            <details className="fold-row">
              <summary>
                <strong>Agregar canción de un grupo o especial</strong>
              </summary>
              <KeepForm action={saveGroupSong} className="stack">
                <input type="hidden" name="meetingId" value={meetingId} />
                {open.length === 1 ? (
                  <>
                    <input
                      type="hidden"
                      name="blockKey"
                      value={open[0].blockKey}
                    />
                    <p className="muted">Actividad: {open[0].name}</p>
                  </>
                ) : (
                  <label className="field">
                    Actividad
                    <select name="blockKey" required defaultValue="">
                      <option value="">Elegí la actividad</option>
                      {open.map((block) => (
                        <option key={block.blockKey} value={block.blockKey}>
                          {block.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {fields()}
                <SubmitButton variant="outline">Guardar</SubmitButton>
              </KeepForm>
            </details>
          </div>
        )}
      </div>
    </details>
  );
}
