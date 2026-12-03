import { SubmitButton } from "@/components/submit-button";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { WEEKDAYS } from "@/lib/meeting-base-input";

/**
 * Create or edit a habitual meeting. `scope` is only asked when creating; a
 * screen that already knows the team passes it as `teamId` instead.
 */
export function MeetingBaseForm({
  action,
  base,
  teamId,
  scope,
}: {
  action: (form: FormData) => void | Promise<void>;
  base?: { id: string; name: string; weekdays: number[]; start: string };
  teamId?: string;
  scope?: { general: boolean; teams: { id: string; name: string }[] };
}) {
  return (
    <form action={action} className="field-grid">
      <RequiredLegend />
      {base && <input type="hidden" name="id" value={base.id} />}
      {teamId && <input type="hidden" name="teamId" value={teamId} />}
      <label className="field">
        <RequiredLabel>Nombre</RequiredLabel>
        <input name="name" defaultValue={base?.name} maxLength={120} required />
      </label>
      <fieldset className="field weekday-row">
        <legend>Días</legend>
        {WEEKDAYS.map((d, i) => (
          <label key={d} className="check-row">
            <input
              type="checkbox"
              name="weekday"
              value={i}
              defaultChecked={base?.weekdays.includes(i)}
            />{" "}
            {d}
          </label>
        ))}
      </fieldset>
      <label className="field">
        <RequiredLabel>Hora de inicio</RequiredLabel>
        <input
          type="time"
          name="start"
          defaultValue={base?.start ?? "10:00"}
          required
        />
      </label>
      {!base && scope && (
        <label className="field">
          Alcance
          <select name="teamId" defaultValue={scope.general ? "" : undefined}>
            {scope.general && (
              <option value="">General (todo el programa)</option>
            )}
            {scope.teams.map((t) => (
              <option key={t.id} value={t.id}>
                Solo {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <SubmitButton variant="outline">
        {base ? "Guardar cambios" : "Crear"}
      </SubmitButton>
    </form>
  );
}
