import { KeepForm, type FormResult } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import { TeamsField } from "@/components/catalog/teams-field";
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
  from,
  defaults,
}: {
  action: (form: FormData) => Promise<FormResult | void> | void;
  base?: {
    id: string;
    name: string;
    weekdays: number[];
    start: string;
    title?: string | null;
    meetingTypeId?: string | null;
    templateId?: string | null;
    teamIds?: string[];
  };
  teamId?: string;
  scope?: { general: boolean; teams: { id: string; name: string }[] };
  /** Screen that sent the person here, to keep its «‹ back» after saving. */
  from?: string;
  /** What can be chosen for the meetings created from it; omit to not ask. */
  defaults?: {
    types: { id: string; name: string }[];
    templates: { id: string; name: string }[];
    teams: { id: string; name: string }[];
  };
}) {
  return (
    <KeepForm action={action} className="field-grid">
      {from && <input type="hidden" name="volver" value={from} />}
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
      {defaults && (
        <>
          <input type="hidden" name="defaults" value="1" />
          <label className="field">
            Título de la reunión
            <input
              name="meetingTitle"
              defaultValue={base?.title ?? ""}
              maxLength={200}
            />
          </label>
          {(
            [
              ["meetingTypeId", "Tipo", defaults.types, base?.meetingTypeId],
              ["templateId", "Plantilla", defaults.templates, base?.templateId],
            ] as const
          ).map(
            ([name, label, items, value]) =>
              items.length > 0 && (
                <label className="field" key={name}>
                  {label}
                  <select name={name} defaultValue={value ?? ""}>
                    <option value="">Sin {label.toLowerCase()}</option>
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              ),
          )}
          {defaults.teams.length > 0 && (
            <TeamsField teams={defaults.teams} initial={base?.teamIds ?? []} />
          )}
        </>
      )}
      <SubmitButton variant="outline">
        {base ? "Guardar cambios" : "Crear"}
      </SubmitButton>
    </KeepForm>
  );
}
