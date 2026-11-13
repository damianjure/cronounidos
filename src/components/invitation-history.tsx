import { dateLabel } from "@/lib/date-label";
import { groupHistory, type HistoryRow } from "@/lib/invitation-history";

const day = (iso: string | null) => (iso ? dateLabel(iso.slice(0, 10)) : null);

/** Who invited whom, to what, and what happened with each team. */
export function InvitationHistory({ rows }: { rows: HistoryRow[] }) {
  const groups = groupHistory(rows);
  return (
    <section className="panel" aria-labelledby="inv-history-title">
      <h2 id="inv-history-title">Historial de invitaciones</h2>
      {groups.length === 0 ? (
        <p className="muted">Todavía no hay invitaciones.</p>
      ) : (
        <ul className="member-list">
          {groups.map((g) => (
            <li key={g.requestId}>
              <strong>{g.person}</strong>
              <div className="muted">
                Invitó {g.invitedBy}
                {day(g.invitedAt) ? ` · ${day(g.invitedAt)}` : ""}
                {g.activatedAt
                  ? ` · cuenta activada el ${day(g.activatedAt)}`
                  : " · cuenta sin activar"}
              </div>
              {g.direct ? <div>Acceso directo: {g.direct}</div> : null}
              {g.access.map((a) => (
                <div key={a.team}>
                  {a.team} · {a.level} · {a.status}
                  {a.respondedAt ? ` (${day(a.respondedAt)})` : ""}
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
