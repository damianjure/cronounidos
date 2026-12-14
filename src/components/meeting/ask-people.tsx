import { SubmitButton } from "@/components/submit-button";
import { askPeople } from "@/lib/staffing-actions";

/** The one button that asks whoever is already chosen, by date only. */
export function AskPeople({
  meetingId,
  count,
}: {
  meetingId: string;
  count: number;
}) {
  return (
    <form action={askPeople} className="page-action">
      <input type="hidden" name="meetingId" value={meetingId} />
      <SubmitButton pendingText="Preguntando…">
        Preguntar a {count} {count === 1 ? "persona" : "personas"}
      </SubmitButton>
    </form>
  );
}
