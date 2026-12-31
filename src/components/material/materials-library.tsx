import { DateTile } from "@/components/date-tile";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { shortDayLabelYear } from "@/lib/home-emphasis";
import { EmptyState } from "@/components/empty-state";
import { TapList, TapRow } from "@/components/tap-row";
import { z } from "zod";
import {
  blockLinks,
  materialStateText,
  materialView,
  songCountText,
} from "@/lib/music/repertoire";
import { argentinaDate } from "@/lib/schedule-list";
import { MaterialsDesk } from "./materials-desk";
import { deskDay } from "@/lib/materials-desk";

// Pestaña «Materiales» de «Recursos»: la próxima reunión arriba, con sus dos
// destinos a la vista; las demás en una fila cada una y las pasadas plegadas
// (29/12/2026). Cada destino sigue chequeando el rol de quien entra.
const UPCOMING = 12;
const PAST = 12;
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
  const [found, before] = await Promise.all([
    a.client
      .from("meetings")
      .select("id,title,date")
      .is("parent_meeting_id", null)
      .gte("date", today)
      .neq("status", "cancelled")
      .order("date")
      .limit(UPCOMING),
    a.client
      .from("meetings")
      .select("id,title,date")
      .is("parent_meeting_id", null)
      .lt("date", today)
      .neq("status", "cancelled")
      .order("date", { ascending: false })
      .limit(PAST),
  ]);
  if (found.error || before.error)
    throw new Error("No se pudieron cargar las reuniones.");
  // One call for every meeting: repertoire_song_counts runs get_repertoire as the
  // caller and returns only the counts, not lyrics, chords or notes (MC-7). A
  // meeting the caller cannot read, or a failed call, just has no count.
  const meetings = found.data ?? [];
  const past = before.data ?? [];
  const all = [...meetings, ...past];
  const counted = all.length
    ? await a.client.rpc("repertoire_song_counts", {
        p_meetings: all.map((m) => m.id),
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
  type Meeting = (typeof all)[number];
  const [next, ...others] = meetings;
  const detailOf = (m: Meeting) => (
    <>
      {shortDayLabelYear(m.date, thisYear)}
      {counts.get(m.id) ? ` · ${counts.get(m.id)}` : ""}
      {states.get(m.id) ? (
        <>
          {" · "}
          <span className="song-nowrap">{states.get(m.id)}</span>
        </>
      ) : null}
    </>
  );
  const canOpenSetlist = (m: Meeting) => readable?.has(m.id) ?? true;
  const destinations = (m: Meeting) => (
    <nav className="editor-toolbar" aria-label={`Contenido de ${m.title}`}>
      {canOpenSetlist(m) && (
        <Link className="button button-outline" href={`/repertorio/${m.id}`}>
          Setlist
        </Link>
      )}
      {canOpenMaterial === true && (
        <Link className="button button-outline" href={`/material/${m.id}`}>
          <span className="visually-hidden">Material de </span>
          Multimedia
        </Link>
      )}
    </nav>
  );
  // One row per meeting. Who also opens Multimedia unfolds it to choose; for
  // the rest the row is the Setlist itself.
  const list = (rows: Meeting[], label: string) =>
    canOpenMaterial === true ? (
      <div className="fold-list song-rows" role="group" aria-label={label}>
        {rows.map((m) => (
          <details className="fold-row" key={m.id}>
            <summary>
              <strong>{m.title}</strong>
              <small>{detailOf(m)}</small>
            </summary>
            {destinations(m)}
          </details>
        ))}
      </div>
    ) : (
      <TapList label={label}>
        {rows.map((m) =>
          canOpenSetlist(m) ? (
            <TapRow
              key={m.id}
              href={`/repertorio/${m.id}`}
              title={m.title}
              detail={detailOf(m)}
            />
          ) : (
            <li className="tap-row" key={m.id}>
              <span className="tap-row-static">
                <span className="tap-row-text">
                  <strong>{m.title}</strong>
                  <small>{detailOf(m)}</small>
                </span>
              </span>
            </li>
          ),
        )}
      </TapList>
    );
  const deskRow = (m: Meeting) => ({
    id: m.id,
    title: m.title,
    date: m.date,
    detail: [deskDay(m.date, today), counts.get(m.id)]
      .filter(Boolean)
      .join(" · "),
    state: states.get(m.id) ?? null,
    setlist: canOpenSetlist(m),
  });
  return (
    <MaterialsDesk
      upcoming={meetings.map(deskRow)}
      past={past.map(deskRow)}
      canOpenMaterial={canOpenMaterial === true}
    >
      <div className="page-heading">
        <div>
          <h2>Materiales</h2>
          <p className="muted">
            Música prepara y comparte el setlist; Multimedia recibe la canción y
            la letra por actividad.
          </p>
        </div>
      </div>
      {next ? (
        <section className="panel" aria-label="Próxima reunión">
          <div className="material-meeting">
            <DateTile date={next.date} />
            <h3>{next.title}</h3>
            <p className="muted">{detailOf(next)}</p>
            {destinations(next)}
          </div>
        </section>
      ) : (
        <EmptyState
          title="No hay reuniones próximas"
          hint="Cuando haya una, vas a poder armar su setlist."
        />
      )}
      {others.length > 0 && (
        <>
          <h3 className="section-heading">Después</h3>
          {list(others, "Reuniones siguientes")}
        </>
      )}
      {past.length > 0 && (
        <details className="panel song-fold">
          <summary>
            <h3>Pasadas</h3>
            <span className="muted">
              {past.length === 1 ? "1 reunión" : `${past.length} reuniones`}
            </span>
          </summary>
          {list(past, "Reuniones pasadas")}
        </details>
      )}
    </MaterialsDesk>
  );
}
