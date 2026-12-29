import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ChipPill } from "@/components/status-pill";
import { TeamDot } from "@/components/team-dot";
import { timeLabel } from "@/lib/date-label";
import { shortDayLabel } from "@/lib/home-emphasis";
import type { ParticipationMeeting } from "@/lib/home-participation";
import type { OwnTurn } from "@/lib/home-turn";
import { answerChip } from "@/lib/status-chip";

/** «Antes → Ahora»: the day a meeting was on and the one it is on now. */
export function DateMove({
  from,
  to,
}: {
  from: { date: string; time: string | null };
  to: { date: string; time: string };
}) {
  return (
    <dl className="day-move">
      <div>
        <dt>Antes{from.time && ` · ${from.time}`}</dt>
        <dd>
          <s>{shortDayLabel(from.date)}</s>
        </dd>
      </div>
      <span className="day-move-line" aria-hidden="true" />
      <div>
        <dt>Ahora · {to.time}</dt>
        <dd>{shortDayLabel(to.date)}</dd>
      </div>
    </dl>
  );
}

/** What the person does in the meeting: one row per post. */
export function DayPosts({ posts }: { posts: OwnTurn["posts"] }) {
  return (
    <ul className="day-posts">
      {posts.map((post) => (
        <li key={post.key}>
          <TeamDot team={post.team} mine />
          <span>
            <strong>{post.name}</strong>
            {post.detail && <small>{post.detail}</small>}
          </span>
          <ChipPill chip={answerChip(post.status)} />
        </li>
      ))}
    </ul>
  );
}

/** Another meeting of the same day, on one line that opens it. */
export function SameDayRow({ meeting }: { meeting: ParticipationMeeting }) {
  return (
    <Link
      className="day-other"
      href={
        meeting.pending
          ? `/bandeja?tab=responder&meeting=${meeting.id}`
          : `/cronograma/${meeting.id}/ver?volver=inicio`
      }
    >
      <time dateTime={meeting.turnStartsAt ?? meeting.startsAt}>
        {timeLabel(
          meeting.turnStartsAt ?? meeting.startsAt,
          "America/Argentina/Buenos_Aires",
        )}
      </time>
      <span>
        <strong>{meeting.title}</strong>
        <small>
          {meeting.post && `${meeting.post} · `}
          {answerChip(meeting.status).label}
        </small>
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </Link>
  );
}
