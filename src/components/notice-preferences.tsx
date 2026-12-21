import { KeepForm, type FormResult } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import { mailGroups } from "@/lib/mail-preferences";

/** One form, one «Guardar»: the email choices and the task reminder hour. */
export function NoticePreferences({
  action,
  muted,
  responsibleOf,
  reminderHour,
}: {
  action: (form: FormData) => Promise<FormResult | void>;
  muted: string[];
  responsibleOf: string[];
  reminderHour: number;
}) {
  return (
    <KeepForm action={action} className="account-notices">
      <h3>Correos</h3>
      <p className="muted">
        Elegí qué te llega por correo. En Avisos ves todo igual.
      </p>
      {mailGroups(responsibleOf).map((group) => (
        <fieldset key={group.title} className="notice-group">
          <legend>{group.title}</legend>
          {group.options.map((o) => (
            <label key={o.kind} className="notice-option">
              <span>{o.label}</span>
              <input type="hidden" name="shown" value={o.kind} />
              <input
                type="checkbox"
                role="switch"
                name="on"
                value={o.kind}
                defaultChecked={!muted.includes(o.kind)}
              />
            </label>
          ))}
        </fieldset>
      ))}
      <div className="notice-option notice-fixed">
        <span>
          <strong>Seguridad y cuenta</strong>
          <small>
            Siempre llegan: contraseña, ingreso con Google, invitación.
          </small>
        </span>
      </div>
      <h3>Recordatorio de tareas</h3>
      <label className="notice-option">
        <span>El día anterior a las</span>
        <select
          name="hour"
          aria-label="Recordarme tareas el día anterior a las"
          defaultValue={String(reminderHour)}
        >
          {Array.from({ length: 24 }, (_, h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, "0")}:00
            </option>
          ))}
        </select>
      </label>
      <SubmitButton>Guardar</SubmitButton>
    </KeepForm>
  );
}
