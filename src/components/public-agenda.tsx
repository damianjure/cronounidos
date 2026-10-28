import Link from "next/link";
import { timeLabel } from "@/lib/date-label";
import { nowKey } from "@/lib/public-now";
export type PublicRow = {
  meeting_id: string;
  activity: string;
  starts_at: string;
  duration_seconds: number;
  timezone: string;
  sort_order: number;
  // Free time, already labelled «Libre» by the server.
  is_free?: boolean;
};
export function PublicAgenda({
  rows,
  individual = false,
  nowKeys = new Set<string>(),
}: {
  rows: PublicRow[];
  individual?: boolean;
  // meeting:sort_order of the public block that is running («Ahora»).
  nowKeys?: Set<string>;
}) {
  const ids = [...new Set(rows.map((r) => r.meeting_id))];
  return (
    <div className="public-agenda">
      {ids.map((id) => {
        const blocks = rows.filter((r) => r.meeting_id === id);
        const first = blocks[0];
        return (
          <section key={id}>
            <h3>
              {new Intl.DateTimeFormat("es-AR", {
                timeZone: first.timezone,
                dateStyle: "full",
              }).format(new Date(first.starts_at))}
            </h3>
            {blocks.map((r, i) => (
              <div
                className={`agenda-row${r.is_free ? " is-free" : ""}`}
                key={`${id}-${i}`}
                data-now={nowKeys.has(nowKey(id, r.sort_order)) || undefined}
              >
                <time dateTime={r.starts_at}>
                  {timeLabel(r.starts_at, r.timezone)}
                  {r.is_free &&
                    `–${timeLabel(
                      Date.parse(r.starts_at) + r.duration_seconds * 1000,
                      r.timezone,
                    )}`}
                </time>
                <span>
                  {nowKeys.has(nowKey(id, r.sort_order)) && (
                    <strong className="now-badge">Ahora </strong>
                  )}
                  {r.activity}
                </span>
                <span className="muted">
                  {Math.round(r.duration_seconds / 60)} min
                </span>
              </div>
            ))}
            {!individual && (
              <Link className="button button-outline" href={`/reuniones/${id}`}>
                Ver agenda
              </Link>
            )}
          </section>
        );
      })}
    </div>
  );
}
