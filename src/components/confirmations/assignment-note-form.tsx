import { KeepForm } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import { setAssignmentNote } from "@/lib/confirmation-actions";
import { MAX_NOTE } from "@/lib/confirmations/model";

/**
 * Where whoever can assign for the team writes (or clears) the note the assigned
 * person reads on their card. Only rendered when the viewer may write it.
 */
export function AssignmentNoteForm({
  meetingId,
  assignmentId,
  note,
  back,
  teamId,
  moment,
}: {
  meetingId: string;
  assignmentId: string;
  note: string | null | undefined;
  /** Where to return after saving; «Respuestas» when omitted. */
  back?: "equipo" | "personas";
  teamId?: string;
  /** Team page only: the moment to leave open after saving. */
  moment?: number;
}) {
  return (
    <details className="tarjeta-note-form">
      <summary>{note ? "Cambiar la nota" : "Dejar una nota"}</summary>
      <KeepForm action={setAssignmentNote} className="field-grid">
        <input type="hidden" name="meetingId" value={meetingId} />
        <input type="hidden" name="assignmentId" value={assignmentId} />
        {back && <input type="hidden" name="back" value={back} />}
        {teamId && <input type="hidden" name="teamId" value={teamId} />}
        {moment !== undefined && (
          <input type="hidden" name="moment" value={moment} />
        )}
        <label className="field">
          Nota para la persona (opcional)
          <textarea
            name="note"
            rows={2}
            maxLength={MAX_NOTE}
            defaultValue={note ?? ""}
            placeholder="Por ejemplo: llegá a las 9:30 para probar la señal"
          />
        </label>
        <SubmitButton variant="outline">Guardar nota</SubmitButton>
      </KeepForm>
    </details>
  );
}
