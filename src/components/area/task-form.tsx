import { SubmitButton } from "@/components/submit-button";
import { saveAreaTask } from "@/app/(interno)/mi-area/actions";
import type { AreaTask } from "@/lib/area-prep";

export type Candidate = { personId: string; name: string };

/** Create or edit a task (A19–A21): title, optional note, Necesaria/Opcional, people, one who closes. */
export function TaskForm({
  meeting,
  team,
  candidates,
  task,
}: {
  meeting: string;
  team: string;
  candidates: Candidate[];
  task?: AreaTask;
}) {
  const assigned = new Set(task?.assignees.map((a) => a.personId));
  const responsible = task?.assignees.find((a) => a.responsible)?.personId;
  return (
    <form action={saveAreaTask} className="auth-form">
      <input type="hidden" name="meeting" value={meeting} />
      <input type="hidden" name="team" value={team} />
      {task && <input type="hidden" name="task" value={task.id} />}
      <label className="field">
        Tarea
        <input
          name="title"
          required
          maxLength={120}
          defaultValue={task?.title}
          placeholder="Ej.: Cargar las letras en el proyector"
        />
      </label>
      <label className="field">
        Nota (opcional)
        <textarea
          name="note"
          maxLength={1000}
          rows={3}
          defaultValue={task?.note ?? ""}
        />
      </label>
      <label>
        <input
          type="checkbox"
          name="required"
          defaultChecked={task ? task.required : true}
        />{" "}
        Necesaria
        <small>
          {" "}
          · Si la destildás queda como Opcional y no frena el estado Lista.
        </small>
      </label>
      <fieldset className="field">
        <legend>Personas asignadas · quién confirma que terminó</legend>
        {candidates.length === 0 && (
          <p className="muted">
            El área no tiene personas cargadas en el directorio.
          </p>
        )}
        {candidates.map((p) => (
          <div key={p.personId}>
            <label>
              <input
                type="checkbox"
                name="people"
                value={p.personId}
                defaultChecked={assigned.has(p.personId)}
              />{" "}
              {p.name}
            </label>{" "}
            <label>
              <input
                type="radio"
                name="responsible"
                value={p.personId}
                defaultChecked={responsible === p.personId}
              />{" "}
              <small>cierra</small>
            </label>
          </div>
        ))}
        <label>
          <input
            type="radio"
            name="responsible"
            value=""
            defaultChecked={!responsible}
          />{" "}
          <small>Sin responsable de cierre</small>
        </label>
      </fieldset>
      <SubmitButton>{task ? "Guardar cambios" : "Agregar tarea"}</SubmitButton>
    </form>
  );
}
