import { Avatar } from "@/components/avatar";
import { initials } from "@/lib/avatar";
import {
  groupByDay,
  historyHour,
  historySentence,
  historyWords,
  type HistoryRow,
} from "@/lib/action-history";

// One line per action: who, what and when, under a heading for each day.
export function HistoryDays({ rows }: { rows: HistoryRow[] }) {
  return groupByDay(rows).map((day) => (
    <div key={day.key} className="history-day">
      <h2>{day.label}</h2>
      <ul className="tap-list">
        {day.rows.map((r, i) => (
          <li className="history-row" key={`${r.at}-${r.source}-${i}`}>
            <Avatar
              size="sm"
              initials={initials("", "", r.actorName ?? "Sistema")}
            />
            <span className="tap-row-text">
              <strong>
                {historySentence(r) ??
                  `${historyWords(r)}${r.subject ? ` · ${r.subject}` : ""}`}
              </strong>
              <small>
                {[r.actorName ?? "Sistema", r.teamName, r.meetingTitle]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
            <time dateTime={r.at}>{historyHour(r.at)}</time>
          </li>
        ))}
      </ul>
    </div>
  ));
}
