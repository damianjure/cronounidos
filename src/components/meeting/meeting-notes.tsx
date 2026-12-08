import Link from "next/link";
import { StatusPill } from "@/components/status-pill";

type MeetingNote = {
  id: string;
  author: string;
  teams: string[];
  body: string;
  unread: boolean;
};

// «Notas entre equipos» of one meeting. A note the person has not opened yet
// carries the attention mark and a way to open it, which marks it as read.
export function MeetingNotes({ notes }: { notes: MeetingNote[] }) {
  if (!notes.length) return null;
  return (
    <section className="panel" aria-labelledby="meeting-notes-title">
      <h2 id="meeting-notes-title">Notas entre equipos</h2>
      <ul className="meeting-notes">
        {notes.map((n) => (
          <li key={n.id} className="note-box">
            <p className="note-to">
              Nota de {n.author} para {n.teams.join(", ")}
            </p>
            {n.unread && (
              <StatusPill tone="warn" icon="alert">
                Sin leer
              </StatusPill>
            )}
            <p>{n.body}</p>
            {n.unread && (
              <Link className="button-text" href={`/notas/${n.id}`}>
                Abrir nota
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
