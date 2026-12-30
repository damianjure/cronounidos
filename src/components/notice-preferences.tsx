import { KeepForm, type FormResult } from "@/components/keep-form";
import { SubmitButton } from "@/components/submit-button";
import { MAIL_TOPICS } from "@/lib/mail-preferences";

/** One form, one «Guardar»: the three email switches and the task reminder hour. */
export function NoticePreferences({
  action,
  muted,
  reminderHour,
}: {
  action: (form: FormData) => Promise<FormResult | void>;
  muted: string[];
  reminderHour: number;
}) {
  return (
    <KeepForm action={action} className="account-notices">
      <h3>Correos</h3>
      <p className="muted">
        Elegí qué te llega por correo. En la Bandeja ves todo igual.
      </p>
      {MAIL_TOPICS.map((t) => (
        <label key={t.key} className="notice-option">
          <span>
            <strong id={`${t.key}-name`}>{t.label}</strong>
            <small id={`${t.key}-detail`}>{t.detail}</small>
          </span>
          <input type="hidden" name="shown" value={t.key} />
          <input
            type="checkbox"
            role="switch"
            name="on"
            value={t.key}
            aria-labelledby={`${t.key}-name`}
            aria-describedby={`${t.key}-detail`}
            defaultChecked={!muted.includes(t.key)}
          />
        </label>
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
