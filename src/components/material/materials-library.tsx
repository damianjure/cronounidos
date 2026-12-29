import { DateTile } from "@/components/date-tile";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { shortDayLabelYear } from "@/lib/home-emphasis";
import { EmptyState } from "@/components/empty-state";
import { z } from "zod";
import {
  blockLinks,
  materialStateText,
  materialView,
  songCountText,
} from "@/lib/music/repertoire";
import { argentinaDate } from "@/lib/schedule-list";

// Pestaña «Materiales» de «Recursos»: las próximas reuniones con su repertorio y
// su material, que es la biblioteca que antes era la entrada «Música por
// reunión». Cada destino sigue chequeando el rol de quien entra.
const countRows = z.array(
  z.object({
    meeting_id: z.string(),
    shared: z.boolean().nullable(),
    songs: z.number().nullable(),
  }),
);

export async function MaterialsLibrary() {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const today = argentinaDate();
  const thisYear = today.slice(0, 4);
  const found = await a.client
    .from("meetings")
    .select("id,title,date")
    .is("parent_meeting_id", null)
    .gte("date", today)
    .neq("status", "cancelled")
    .order("date")
    .limit(12);
  if (found.error) throw new Error("No se pudieron cargar las reuniones.");
  // One call for every meeting: repertoire_song_counts runs get_repertoire as the
  // caller and returns only the counts, not lyrics, chords or notes (MC-7). A
  // meeting the caller cannot read, or a failed call, just has no count.
  const meetings = found.data ?? [];
  const counted = meetings.length
    ? await a.client.rpc("repertoire_song_counts", {
        p_meetings: meetings.map((m) => m.id),
      })
    : { data: [], error: null };
  const parsed = counted.error ? null : countRows.safeParse(counted.data);
  // The meetings whose repertoire the caller can open. Null when the lookup
  // failed: the link stays and the page itself answers.
  // «Material de Multimedia» only for who can open it (Multimedia, Producción,
  // Admin); without the answer the link is not offered.
  const { data: canOpenMaterial } = await a.client.rpc("can_open_material", {
    p_org: a.orgId,
  });
  const readable = parsed?.success
    ? new Set(parsed.data.map((row) => row.meeting_id))
    : null;
  // What Multimedia still has to look at, per meeting (only for who opens it).
  const states = new Map<string, string | null>(
    canOpenMaterial === true
      ? await Promise.all(
          meetings.map(async (m) => {
            const [mat, links] = await Promise.all([
              a.client.rpc("get_material", { p_meeting: m.id }),
              a.client.rpc("list_block_links", { p_meeting: m.id }),
            ]);
            const view = mat.error ? null : materialView.safeParse(mat.data);
            const linked = links.error
              ? null
              : blockLinks.safeParse(links.data);
            return [
              m.id,
              materialStateText(
                view?.success ? view.data : null,
                linked?.success ? linked.data.map((l) => l.blockKey) : [],
              ),
            ] as const;
          }),
        )
      : [],
  );
  const counts = new Map<string, string | null>(
    (parsed?.success ? parsed.data : []).map(
      (row) => [row.meeting_id, songCountText(row.songs, row.shared)] as const,
    ),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <h2>Materiales</h2>
          <p className="muted">
            Música prepara y comparte el setlist; Multimedia recibe la canción y
            la letra por actividad.
          </p>
        </div>
      </div>
      <ul className="list-clean">
        {meetings.map((m) => (
          <li className="material-meeting" key={m.id}>
            <DateTile date={m.date} />
            <h3>{m.title}</h3>
            <p className="muted">
              {shortDayLabelYear(m.date, thisYear)}
              {counts.get(m.id) ? ` · ${counts.get(m.id)}` : ""}
              {states.get(m.id) ? (
                <>
                  {" · "}
                  <span className="song-nowrap">{states.get(m.id)}</span>
                </>
              ) : null}
            </p>
            <nav
              className="editor-toolbar"
              aria-label={`Contenido de ${m.title}`}
            >
              {(readable?.has(m.id) ?? true) && (
                <Link
                  className="button button-outline"
                  href={`/repertorio/${m.id}`}
                >
                  Setlist
                </Link>
              )}
              {canOpenMaterial === true && (
                <Link
                  className="button button-outline"
                  href={`/material/${m.id}`}
                >
                  <span className="visually-hidden">Material de </span>
                  Multimedia
                </Link>
              )}
            </nav>
          </li>
        ))}
      </ul>
      {!meetings.length && (
        <EmptyState
          title="No hay reuniones próximas"
          hint="Cuando haya una, vas a poder armar su setlist."
        />
      )}
    </>
  );
}
