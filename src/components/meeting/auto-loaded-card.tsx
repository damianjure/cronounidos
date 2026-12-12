import { SubmitButton } from "@/components/submit-button";
import { undoAutoLoad } from "@/lib/staffing-actions";

export const loadedText = (n: number) =>
  n === 1
    ? "Se cargó 1 persona que podía este día."
    : `Se cargaron ${n} personas que podían este día.`;
export const removedText = (n: number) =>
  n === 1 ? "Se quitó 1 persona" : `Se quitaron las ${n} personas`;

/** Who the meeting loaded on its own, with «Deshacer». Drafts only. */
export function AutoLoadedCard({
  meetingId,
  count,
}: {
  meetingId: string;
  count: number;
}) {
  return (
    <section className="undo-card" aria-label="Personas cargadas solas">
      <p>{loadedText(count)}</p>
      <div className="undo-row">
        <form action={undoAutoLoad}>
          <input type="hidden" name="meetingId" value={meetingId} />
          <SubmitButton variant="outline" pendingText="Deshaciendo…">
            Deshacer
          </SubmitButton>
        </form>
      </div>
    </section>
  );
}
