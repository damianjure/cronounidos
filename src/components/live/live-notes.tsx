import {
  liveNotes,
  type LiveNote,
  type TeamNotes,
} from "@/lib/live/live-notes";

/** Indications of an activity, each with whose it is or which part it is for. */
export function NoteList({ notes }: { notes: LiveNote[] }) {
  if (notes.length === 0) return null;
  return (
    <ul className="live-notes" aria-label="Indicaciones">
      {notes.map((note) => (
        <li key={note.key}>
          <strong>{note.label}:</strong> {note.text}
        </li>
      ))}
    </ul>
  );
}

/** Every team's indications, folded: each team in its own box. */
export function TeamNoteFold({ teams }: { teams: TeamNotes[] }) {
  if (teams.length === 0) return null;
  const total = teams.reduce((sum, team) => sum + team.notes.length, 0);
  return (
    <details className="live-team-notes">
      <summary>Indicaciones por equipo · {total}</summary>
      <ul>
        {teams.map(({ team, notes }) => (
          <li key={team}>
            <strong>{team}</strong>
            <ul>
              {notes.map((note) => (
                <li key={note.key}>
                  {note.part && <span className="muted">{note.part}: </span>}
                  {note.text}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function LiveNotes({
  block,
}: {
  block: Parameters<typeof liveNotes>[0];
}) {
  return <NoteList notes={liveNotes(block)} />;
}
