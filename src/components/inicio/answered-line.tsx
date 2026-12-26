import Link from "next/link";
import { Check } from "lucide-react";
import type { ParticipationMeeting } from "@/lib/home-participation";

/**
 * After answering a turn from Inicio, the answer stays where the card was
 * (07/12/2026, option 15), with a way to change it. The status is the saved
 * one, read again from the person's meetings, never taken from the URL.
 */
export function AnsweredLine({
  meeting,
  showTitle = true,
}: {
  meeting: Pick<ParticipationMeeting, "id" | "title" | "status">;
  /** False inside the meeting, where the title is already on top. */
  showTitle?: boolean;
}) {
  const said =
    meeting.status === "unavailable" ? "Avisaste que no podés" : "Confirmaste";
  const text = showTitle ? `${said} · ${meeting.title}` : said;
  return (
    <p className="panel answered-line" role="status">
      <span className="answered-mark" aria-hidden="true">
        <Check size={18} />
      </span>
      <span className="answered-text">{text}</span>
      {/* The hash is the meeting's card: the Bandeja lands on it, not on top. */}
      <Link
        href={`/bandeja?tab=responder&meeting=${meeting.id}#respuesta-${meeting.id}`}
      >
        Cambiar respuesta
      </Link>
    </p>
  );
}
