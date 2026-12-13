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
}: {
  meeting: Pick<ParticipationMeeting, "id" | "title" | "status">;
}) {
  const text =
    meeting.status === "unavailable"
      ? `Avisaste que no podés · ${meeting.title}`
      : `Confirmaste · ${meeting.title}`;
  return (
    <p className="panel answered-line" role="status">
      <span className="answered-mark" aria-hidden="true">
        <Check size={18} />
      </span>
      <span className="answered-text">{text}</span>
      <Link href={`/respuestas?tab=confirmar&meeting=${meeting.id}`}>
        Cambiar respuesta
      </Link>
    </p>
  );
}
