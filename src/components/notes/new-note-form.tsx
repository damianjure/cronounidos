import type { SupabaseClient } from "@supabase/supabase-js";
import { SheetDialog } from "@/components/account-sheet";
import { DraftForm } from "@/components/draft-form";
import { NoteReach } from "@/components/notes/note-reach";
import { SubmitButton } from "@/components/submit-button";
import { dateLabel } from "@/lib/date-label";
import { noteReach, type NoteGap } from "@/lib/note-reach";
import { personLabel } from "@/lib/people-label";
import { MEETING_CHOICES_LIMIT } from "@/lib/request-meetings";
import { argentinaDate } from "@/lib/schedule-list";
import { noteCandidates } from "@/lib/team-notes";
import { sendNote } from "@/app/(interno)/notas/actions";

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

export type NoteSheetData = {
  /** team_note_candidates refuses people who cannot send; a failed read too. */
  canSend: boolean;
  teams: { id: string; name: string }[];
  teamsTruncated: boolean;
  meetings: { id: string; title: string; date: string }[];
  candidates: { userId: string; name: string; teams: string[] }[];
  /** Teams nobody assigned would read a linked note in; null if it failed. */
  reach: NoteGap[] | null;
};

/** Everything the «Nueva nota» sheet needs; `canSend` false means no button. */
export async function loadNoteSheetData(
  client: SupabaseClient,
  orgId: string,
): Promise<NoteSheetData> {
  const [teams, meetings] = await Promise.all([
    client
      .from("teams")
      .select("id,name,area_key")
      .eq("active", true)
      .in("area_key", NOTE_TEAMS)
      .order("name")
      .limit(MAX_NOTE_TEAMS + 1),
    client
      .from("meetings")
      .select("id,title,date")
      .is("parent_meeting_id", null)
      .gte("date", argentinaDate())
      .neq("status", "cancelled")
      .order("date")
      .limit(MEETING_CHOICES_LIMIT),
  ]);
  const all = teams.data ?? [];
  const shown = all.slice(0, MAX_NOTE_TEAMS);
  const choices: NoteSheetData["meetings"] = meetings.data ?? [];
  const [people, gaps] = teams.error
    ? [null, null]
    : await Promise.all([
        client.rpc("team_note_candidates", {
          p_org: orgId,
          p_teams: shown.map((t) => t.id),
        }),
        client.rpc("team_note_reach", {
          p_org: orgId,
          p_meetings: choices.map((m) => m.id),
          p_teams: shown.map((t) => t.id),
        }),
      ]);
  const reach = noteReach.safeParse(gaps?.error ? null : gaps?.data);
  const candidates = noteCandidates.safeParse(people?.data);
  return {
    canSend: !!people && !people.error && candidates.success,
    teams: shown.map((t) => ({ id: t.id, name: t.name })),
    teamsTruncated: all.length > MAX_NOTE_TEAMS,
    meetings: choices,
    candidates: candidates.success ? candidates.data : [],
    reach: reach.success ? reach.data : null,
  };
}

/** The «Nueva nota» sheet. Opens from the button with target `sheet-nueva-nota`. */
export function NewNoteSheet({
  userId,
  data,
}: {
  userId: string;
  data: NoteSheetData;
}) {
  return (
    <SheetDialog id="nueva-nota" title="Nueva nota">
      <DraftForm
        action={sendNote}
        userId={userId}
        name="notas"
        className="stack"
      >
        <label className="field">
          Nota
          <textarea name="body" required rows={4} maxLength={2000} />
        </label>
        <fieldset className="field">
          <legend>Para</legend>
          {data.teams.map((t) => (
            <label key={t.id} className="check">
              <input type="checkbox" name="team" value={t.id} /> {t.name}
            </label>
          ))}
          {data.teamsTruncated && (
            <p className="muted">
              Se muestran los primeros {MAX_NOTE_TEAMS} equipos.
            </p>
          )}
        </fieldset>
        <label className="field">
          Reunión (opcional)
          <select name="meetingId" defaultValue="">
            <option value="">Sin reunión</option>
            {data.meetings.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} · {dateLabel(m.date)}
              </option>
            ))}
          </select>
        </label>
        <NoteReach gaps={data.reach} teams={data.teams} />
        {data.candidates.length > 0 && (
          <details className="fold-form">
            <summary>Mencionar a (opcional)</summary>
            <fieldset className="field">
              <legend className="sr-only">Mencionar a (opcional)</legend>
              {data.candidates.map((c) => (
                <label key={c.userId} className="check">
                  <input type="checkbox" name="mention" value={c.userId} />{" "}
                  {personLabel(c.name, data.candidates, c.teams)}
                </label>
              ))}
              <p className="muted">
                Con menciones, solo la leen quien la escribe y las personas
                mencionadas.
              </p>
            </fieldset>
          </details>
        )}
        <SubmitButton>Enviar nota</SubmitButton>
      </DraftForm>
    </SheetDialog>
  );
}
