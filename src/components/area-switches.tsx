import { SubmitButton } from "@/components/submit-button";
import {
  areaSwitchLabels,
  areaSwitchNames,
  type AreaSwitchRow,
} from "@/lib/area-switches";

/** S4 · «Interruptores del área»: what the Colabora of this area may do. */
export function AreaSwitchesSection({
  teamId,
  areaName,
  rows,
  canEdit,
  action,
}: {
  teamId: string;
  areaName: string;
  rows: AreaSwitchRow[];
  canEdit: boolean;
  action: (form: FormData) => void | Promise<void>;
}) {
  const on = new Set(rows.filter((r) => r.enabled).map((r) => r.switch));
  return (
    <section className="panel" aria-labelledby="switches-title">
      <h2 id="switches-title">Interruptores del área</h2>
      <p className="muted">
        Definen qué puede hacer cada Integrante (Colabora) de {areaName}.
        Gestionar el equipo, aprobar tareas propuestas, nombrar responsables,
        dar cuentas y ver contactos siguen siendo solo de la persona
        responsable.
      </p>
      {!canEdit && (
        <p role="note" className="notice">
          Solo Admin o la persona responsable de esta área pueden cambiar los
          interruptores.
        </p>
      )}
      <form action={action}>
        <input type="hidden" name="team" value={teamId} />
        <fieldset disabled={!canEdit}>
          <legend className="sr-only">Interruptores de {areaName}</legend>
          {areaSwitchNames.map((name) => (
            <label key={name} className="check-row">
              <input
                type="checkbox"
                name={name}
                defaultChecked={on.has(name)}
                disabled={!canEdit}
              />
              <span>
                <strong>{areaSwitchLabels[name].label}</strong>
                <span className="muted"> · {areaSwitchLabels[name].hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {canEdit && <SubmitButton>Guardar interruptores</SubmitButton>}
      </form>
    </section>
  );
}
