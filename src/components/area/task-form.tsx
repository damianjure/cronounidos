"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import Link from "next/link";
import { useActionState, useState } from "react";
import { PillPicker } from "@/components/pick/pill-picker";
import { useTypedForm } from "@/components/side-form";
import { SubmitButton } from "@/components/submit-button";
import { useFormFeedback } from "@/components/form-feedback";
import { saveAreaTask } from "@/app/(interno)/mi-area/actions";
import { pastDueWarning, type AreaTask } from "@/lib/area-prep";
import type { FormResult } from "@/lib/ux-forms";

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
  const [saved, setSaved] = useState(false);
  const other = useTypedForm(true);
  const [state, action] = useActionState(
    keepOnFailure(async (before: FormResult, form: FormData) => {
      const result = await saveAreaTask(before, other.stay(form));
      // Saved without leaving, because another form has something typed.
      if (result && !result.message) {
        other.clear();
        setSaved(true);
        if (!task) {
          setTitle("");
          setNote("");
          setDue("");
          setRequired(true);
          setPeople([]);
          setResponsible("");
        }
      }
      return result;
    }),
    { message: "" },
  );
  const { ref, attrs, error } = useFormFeedback(state);
  const options = candidates.map((p) => ({ id: p.personId, name: p.name }));
  const assign = (next: string[]) => {
    setPeople(next);
    // Whoever no longer works on the task cannot close it.
    if (responsible && !next.includes(responsible)) setResponsible("");
  };
  const chooseCloser = (next: string[]) => {
    const personId = next[0] ?? "";
    setResponsible(personId);
    // The one who closes is also assigned.
    if (personId && !people.includes(personId))
      setPeople([...people, personId]);
  };
  return (
    <form
      {...other.attrs}
      action={action}
      ref={ref}
      className="auth-form"
      // React resets a form after its action: a rejected save would tick
      // «Necesaria» back on.
      onReset={(event) => event.preventDefault()}
    >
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
          Vence ese día a las 23:59. Avisamos el día anterior a las 17:00.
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
      {candidates.length === 0 ? (
        <p className="muted">
          El equipo no tiene personas cargadas en el directorio.{" "}
          <Link className="link-action" href={`/mi-area/equipo?area=${team}`}>
            Sumar personas
          </Link>
        </p>
      ) : (
        <>
          <input type="hidden" name="responsible" value={responsible} />
          <PillPicker
            options={options}
            value={people}
            onChange={assign}
            name="people"
            legend="Personas asignadas"
            searchLabel="Sumar una persona"
            marked={responsible}
            markedLabel="Cierra la tarea"
          />
          <PillPicker
            mode="single"
            options={options}
            value={responsible ? [responsible] : []}
            onChange={chooseCloser}
            legend="Quién confirma que terminó (opcional)"
            searchLabel="Escribí para elegir quién cierra"
            noMatch="Nadie del equipo coincide."
            addHint="cierra la tarea"
          />
          <p className="muted">Quien cierra queda asignada a la tarea.</p>
          {error("people")}
        </>
      )}
      {/* Junto al botón: las personas ocupan lugar y el foco del aviso
          tiene que dejar a la vista también el botón para reintentar. */}
      {state.message && (
        <p className="form-message error" role="alert" tabIndex={-1}>
          {state.message}
        </p>
      )}
      <SubmitButton variant={task ? "outline" : "default"}>
        {task ? "Guardar cambios" : "Agregar tarea"}
      </SubmitButton>
      {saved && !other.typed && (
        <p className="muted" role="status">
          Tarea guardada.
        </p>
      )}
      {other.dialog}
    </form>
  );
}
