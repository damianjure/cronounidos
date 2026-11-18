"use client";
import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { useFormFeedback } from "@/components/form-feedback";
import { saveAreaTask } from "@/app/(interno)/mi-area/actions";
import { pastDueWarning, type AreaTask } from "@/lib/area-prep";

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
  const [state, action] = useActionState(saveAreaTask, { message: "" });
  const { ref, attrs, error } = useFormFeedback(state);
  // Controlled, so a rejected save keeps what was typed (acta L1566).
  const [title, setTitle] = useState(task?.title ?? "");
  const [note, setNote] = useState(task?.note ?? "");
  const [due, setDue] = useState(task?.dueDate ?? "");
  const [required, setRequired] = useState(task ? task.required : true);
  const [people, setPeople] = useState<string[]>(
    task?.assignees.map((a) => a.personId) ?? [],
  );
  const [responsible, setResponsible] = useState(
    task?.assignees.find((a) => a.responsible)?.personId ?? "",
  );
  const toggle = (personId: string, on: boolean) => {
    setPeople((current) =>
      on
        ? [...current.filter((id) => id !== personId), personId]
        : current.filter((id) => id !== personId),
    );
    // Whoever no longer works on the task cannot close it.
    if (!on && responsible === personId) setResponsible("");
  };
  const chooseCloser = (personId: string) => {
    setResponsible(personId);
    // The one who closes is also assigned.
    if (personId)
      setPeople((c) => (c.includes(personId) ? c : [...c, personId]));
  };
  return (
    <form action={action} ref={ref} className="auth-form">
      <input type="hidden" name="meeting" value={meeting} />
      <input type="hidden" name="team" value={team} />
      {(task || state.savedId) && (
        <input
          type="hidden"
          name="task"
          value={task?.id ?? state.savedId ?? ""}
        />
      )}
      <label className="field">
        Tarea
        <input
          name="title"
          required
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          {...attrs("title")}
          placeholder="Ej.: Cargar las letras en el proyector…"
        />
        {error("title")}
      </label>
      <label className="field">
        Nota (opcional)
        <textarea
          name="note"
          maxLength={1000}
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          {...attrs("note")}
        />
        {error("note")}
      </label>
      <label className="field">
        Fecha límite (opcional)
        <input
          type="date"
          name="due"
          value={due}
          onChange={(e) => setDue(e.target.value)}
        />
        <span className="muted">
          Vence a las 23:59 de ese día (hora de Buenos Aires). Se recuerda el
          día anterior a las 17:00.
        </span>
        {pastDueWarning(due) && (
          <span className="form-message error" role="status">
            {pastDueWarning(due)}
          </span>
        )}
      </label>
      <label className="check-row">
        <input
          type="checkbox"
          name="required"
          checked={required}
          onChange={(e) => setRequired(e.target.checked)}
        />
        <span>
          Necesaria
          <small>
            {" "}
            · Si la destildás queda como Opcional y no frena el estado Lista.
          </small>
        </span>
      </label>
      <fieldset className="field">
        <legend>Personas asignadas · quién confirma que terminó</legend>
        <p className="muted">Quien cierra queda asignada a la tarea.</p>
        {candidates.length === 0 && (
          <p className="muted">
            El equipo no tiene personas cargadas en el directorio.
          </p>
        )}
        {candidates.map((p) => (
          <div key={p.personId} className="person-row">
            <label className="check-row">
              <input
                type="checkbox"
                name="people"
                value={p.personId}
                checked={people.includes(p.personId)}
                onChange={(e) => toggle(p.personId, e.target.checked)}
              />
              {p.name}
            </label>
            <label className="check-row">
              <input
                type="radio"
                name="responsible"
                value={p.personId}
                checked={responsible === p.personId}
                onChange={() => chooseCloser(p.personId)}
              />
              <small>cierra</small>
            </label>
          </div>
        ))}
        <label className="check-row">
          <input
            type="radio"
            name="responsible"
            value=""
            checked={!responsible}
            onChange={() => chooseCloser("")}
          />
          <small>Sin responsable de cierre</small>
        </label>
        {error("people")}
      </fieldset>
      {/* Junto al botón: la lista de personas es larga y el foco del aviso
          tiene que dejar a la vista también el botón para reintentar. */}
      {state.message && (
        <p className="form-message error" role="alert" tabIndex={-1}>
          {state.message}
        </p>
      )}
      <SubmitButton>{task ? "Guardar cambios" : "Agregar tarea"}</SubmitButton>
    </form>
  );
}
