import { KeepForm } from "@/components/keep-form";
import { RequiredLabel } from "@/components/ui/required";
import { z } from "zod";
import { SubmitButton } from "@/components/submit-button";
import { confirmationLabels } from "@/lib/confirmations/model";
import { AssignmentNoteForm } from "@/components/confirmations/assignment-note-form";
import { editTeamResponsible } from "@/app/(interno)/cronograma/[id]/equipos/[teamId]/actions";

export const teamResponsiblesSchema = z.object({
  version: z.number().int().positive(),
  people: z.array(z.object({ id: z.uuid(), name: z.string() })),
  roles: z.array(z.object({ id: z.uuid(), name: z.string() })),
  blocks: z.array(
    z.object({
      id: z.uuid(),
      responsibles: z.array(
        z.object({
          assignmentId: z.uuid(),
          personName: z.string(),
          roleName: z.string().nullable(),
          status: z.enum(["pending", "confirmed", "unavailable", "unsure"]),
          // The manager's note; whoever sees this list can write it.
          note: z.string().nullable().optional(),
        }),
      ),
    }),
  ),
});
type Data = z.infer<typeof teamResponsiblesSchema>;
const statuses = confirmationLabels;

export function TeamResponsibles({
  meetingId,
  teamId,
  blockId,
  moment,
  data,
  availabilityException = false,
}: {
  meetingId: string;
  teamId: string;
  blockId: string;
  moment?: number;
  data: Data;
  availabilityException?: boolean;
}) {
  const block = data.blocks.find((entry) => entry.id === blockId);
  if (!block) return null;
  const fields = (
    <>
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="blockId" value={blockId} />
      <input type="hidden" name="moment" value={moment} />
      <input type="hidden" name="version" value={data.version} />
    </>
  );
  return (
    <section className="editor-fields" aria-label="Responsables del equipo">
      <h3>Responsables</h3>
      <ul className="member-list">
        {block.responsibles.map((assignment) => (
          <li key={assignment.assignmentId}>
            <strong>{assignment.personName}</strong> —{" "}
            {assignment.roleName ?? "Sin función"} —{" "}
            {statuses[assignment.status]}
            {assignment.note && (
              <p className="muted">Nota: {assignment.note}</p>
            )}
            <AssignmentNoteForm
              meetingId={meetingId}
              assignmentId={assignment.assignmentId}
              note={assignment.note}
              back="equipo"
              teamId={teamId}
              moment={moment}
            />
            <details>
              <summary>
                Quitar
                <span className="visually-hidden">
                  {" "}
                  {assignment.personName}
                </span>
              </summary>
              <form action={editTeamResponsible}>
                {fields}
                <input type="hidden" name="action" value="remove" />
                <input
                  type="hidden"
                  name="assignmentId"
                  value={assignment.assignmentId}
                />
                <SubmitButton variant="outline" pendingText="Quitando…">
                  Confirmar quitar responsable
                </SubmitButton>
              </form>
            </details>
          </li>
        ))}
      </ul>
      {!block.responsibles.length && <p className="muted">Sin responsables.</p>}
      <details open={availabilityException}>
        <summary>+ Persona</summary>
        <KeepForm action={editTeamResponsible} className="editor-fields">
          {fields}
          <input type="hidden" name="action" value="add" />
          <label className="field">
            <RequiredLabel>Persona del equipo</RequiredLabel>
            <select name="personId" required defaultValue="">
              <option value="" disabled>
                Elegí una persona
              </option>
              {data.people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Función del responsable
            <select name="roleId" defaultValue="">
              <option value="">Sin función</option>
              {data.roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </label>
          <details open={availabilityException}>
            <summary>Excepción de disponibilidad</summary>
            <label className="field">
              Motivo, si la persona marcó que no está disponible ese día
              <input name="unavailableReason" minLength={3} maxLength={300} />
            </label>
            <p className="muted">
              Solo si acordaron la excepción. Entre 3 y 300 caracteres; queda
              registrada para Coordinación.
            </p>
          </details>
          <SubmitButton
            variant="outline"
            disabled={!data.people.length}
            pendingText="Agregando…"
          >
            Agregar responsable del equipo
          </SubmitButton>
        </KeepForm>
      </details>
      {!data.people.length && (
        <p className="muted">
          Agregá integrantes activos a este equipo desde Personas antes de
          asignarlos.
        </p>
      )}
    </section>
  );
}
