import type { MeetingObservations } from "@/lib/cierre-observations";

export function ReceivedObservations({ rows }: { rows: MeetingObservations }) {
  return (
    <section className="panel" aria-labelledby="received">
      <h2 id="received">Observaciones recibidas</h2>
      {rows.length === 0 ? (
        <p className="muted">Todavía no hay observaciones.</p>
      ) : (
        <ul className="member-list">
          {rows.map((o) => (
            <li key={o.id}>
              <strong>{o.author}</strong>
              {o.blockKey ? ` · ${o.blockKey}` : ""}
              <p>{o.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
