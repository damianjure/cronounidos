import { unpaddedDay } from "@/lib/date-label";
import { shortDayLabel } from "@/lib/home-emphasis";

/** What an answer is about; a part that is not known is left out. */
export type AnsweredMeeting = { title?: string; date?: string; time?: string };

/** Under «¿Confirmás…?»: the meeting in bold, then day, time and post. */
export function answerDetail(
  meeting: AnsweredMeeting | undefined,
  posts: string[] = [],
) {
  const line = [
    meeting?.date && unpaddedDay(shortDayLabel(meeting.date)),
    meeting?.time,
    posts.join(", "),
  ]
    .filter(Boolean)
    .join(" · ");
  if (!meeting?.title && !line) return undefined;
  return (
    <p>
      {meeting?.title && <strong>{meeting.title}</strong>}
      {meeting?.title && line && <br />}
      {line}
    </p>
  );
}
