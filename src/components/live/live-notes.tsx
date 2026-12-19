import { liveNotes, type LiveNote } from "@/lib/live/live-notes";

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

export function LiveNotes({
  block,
}: {
  block: Parameters<typeof liveNotes>[0];
}) {
  return <NoteList notes={liveNotes(block)} />;
}
