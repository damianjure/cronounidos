import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { EmptyState } from "@/components/empty-state";
import { dateLabel } from "@/lib/date-label";
import { noteCandidates, noteErrorText, noteList } from "@/lib/team-notes";
import { sendNote } from "./actions";
import { argentinaDate } from "@/lib/schedule-list";

export const metadata = { title: "Notas entre equipos" };

// MC-4: team_note_candidates and send_team_note refuse more than this many
// recipient teams; asking for more made the whole form vanish without a word.
const MAX_NOTE_TEAMS = 6;

const NOTE_TEAMS = [
  "music",
  "sound",
  "stream",
  "sound_stream",
  "multimedia",
  "program",
];

export default async function Notes({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; archivadas?: string }>;
}) {
  const query = await searchParams;
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const today = argentinaDate();
  const [list, teams, meetings] = await Promise.all([
    a.client.rpc("list_team_notes", { p_org: a.orgId }),
    a.client
      .from("teams")
      .select("id,name,area_key")
      .eq("active", true)
      .in("area_key", NOTE_TEAMS)
      .order("name")
      .limit(MAX_NOTE_TEAMS + 1),
    a.client
      .from("meetings")
      .select("id,title,date")
      .is("parent_meeting_id", null)
      .gte("date", today)
      .neq("status", "cancelled")
      .order("date")
      .limit(12),
  ]);
  const notes = noteList.safeParse(list.data);
  if (list.error || !notes.success)
    throw new Error("No se pudieron cargar las notas.");
  const allTeamRows = teams.data ?? [];
  const teamRows = allTeamRows.slice(0, MAX_NOTE_TEAMS);
  const teamsTruncated = allTeamRows.length > MAX_NOTE_TEAMS;
  // team_note_candidates refuses people who cannot send: it doubles as the
  // «can send» check, like pastor_recipients does for requests.
  const people = await a.client.rpc("team_note_candidates", {
    p_org: a.orgId,
    p_teams: teamRows.map((t) => t.id),
  });
  const candidates = noteCandidates.safeParse(people.data);
  const canSend = !people.error && candidates.success;
  const showArchived = query.archivadas === "1";
  const visible = notes.data.filter((n) => n.archived === showArchived);
  const archivedCount = notes.data.filter((n) => n.archived).length;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Notas entre equipos</h1>
          <p className="muted">
            Dejá una nota a uno o varios equipos. Con menciones, solo la leen
            quien la escribe y las personas mencionadas.
          </p>
        </div>
      </div>
      {query.ok && (
        <p className="notice" role="status">
          {query.ok === "eliminada" ? "Nota eliminada." : "Listo."}
        </p>
      )}
      {query.error && (
        <p className="notice" role="alert">
          {noteErrorText[query.error] ?? noteErrorText.datos}
        </p>
      )}
      <div className="editor-toolbar">
        <Link
          href="/notas"
          className="pill"
          aria-current={showArchived ? undefined : "page"}
        >
          Bandeja
        </Link>
        <Link
          href="/notas?archivadas=1"
          className="pill"
          aria-current={showArchived ? "page" : undefined}
        >
          Archivadas ({archivedCount})
        </Link>
      </div>
      <ul
        className="stack"
        style={{ listStyle: "none", padding: 0, margin: 0 }}
      >
        {visible.map((n) => (
          <li className="panel" key={n.id}>
            <div className="editor-toolbar">
              {n.unread && (
                <span className="pill" data-tone="pending">
                  Sin leer
                </span>
              )}
              <span className="pill">Para {n.teams.join(", ")}</span>
              {n.withMentions && <span className="pill">Con menciones</span>}
            </div>
            <h2>
              <Link href={`/notas/${n.id}`}>
                {n.body.length > 140 ? `${n.body.slice(0, 140)}…` : n.body}
              </Link>
            </h2>
            <p className="muted">
              {n.mine ? "Escribiste vos" : `de ${n.author}`}
              {n.meetingTitle ? ` · ${n.meetingTitle}` : ""}
              {n.replyCount
                ? ` · ${n.replyCount} ${n.replyCount === 1 ? "respuesta" : "respuestas"}`
                : ""}
            </p>
          </li>
        ))}
      </ul>
      {!visible.length && (
        <EmptyState
          title={
            showArchived ? "No hay notas archivadas" : "No hay notas por ahora"
          }
          hint="Cuando llegue una, la vas a ver acá."
        />
      )}
      {canSend && (
        <details
          className="panel new-request"
          open={!notes.data.length || Boolean(query.error) || undefined}
        >
          <summary>+ Nueva nota</summary>
          <form action={sendNote} className="stack">
            <fieldset className="field">
              <legend>Para (uno o varios equipos)</legend>
              {teamRows.map((t) => (
                <label key={t.id} className="check">
                  <input type="checkbox" name="team" value={t.id} /> {t.name}
                </label>
              ))}
              {teamsTruncated && (
                <p className="muted">
                  Se muestran los primeros {MAX_NOTE_TEAMS} equipos.
                </p>
              )}
            </fieldset>
            <label className="field">
              Reunión (opcional)
              <select name="meetingId" defaultValue="">
                <option value="">Sin reunión</option>
                {(meetings.data ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} · {dateLabel(m.date)}
                  </option>
                ))}
              </select>
            </label>
            {candidates.success && candidates.data.length > 0 && (
              <fieldset className="field">
                <legend>
                  Mencionar a (opcional: solo estas personas y vos la leen)
                </legend>
                {candidates.data.map((c) => (
                  <label key={c.userId} className="check">
                    <input type="checkbox" name="mention" value={c.userId} />{" "}
                    {c.name}
                  </label>
                ))}
              </fieldset>
            )}
            <label className="field">
              Nota
              <textarea name="body" required rows={4} maxLength={2000} />
            </label>
            <SubmitButton>Enviar nota</SubmitButton>
          </form>
        </details>
      )}
    </>
  );
}
