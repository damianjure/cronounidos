"use client";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useFormFeedback } from "@/components/form-feedback";
import Link from "next/link";
import { useState, useActionState } from "react";
import { createMeeting } from "@/app/(interno)/cronograma/actions";
import { Button } from "@/components/ui/button";
import { DEFAULT_TIMEZONE, type CatalogItem } from "@/lib/editor/model";
export function NewMeetingForm({
  types,
  series,
  templates,
  defaultDate,
}: {
  defaultDate?: string;
  types: CatalogItem[];
  series: CatalogItem[];
  templates: CatalogItem[];
}) {
  const [state, action, pending] = useActionState(createMeeting, {
    message: "",
  });
  const { ref: formRef, attrs, error: fieldError } = useFormFeedback(state);
  const [values, setValues] = useState<Record<string, string>>({
    title: "",
    date: defaultDate ?? "",
    startLocalTime: "10:00",
    meetingTypeId: "",
    seriesId: "",
    templateId: "",
    repeatUntil: "",
  });
  const input = (name: string) => ({
    ...attrs(name),
    disabled: pending,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setValues((v) => ({ ...v, [name]: e.target.value })),
  });
  return (
    <section className="panel auth-form">
      <h1>Nueva reunión</h1>
      <form action={action} ref={formRef}>
        <RequiredLegend />
        {/* A selector with only «Sin …» says nothing: it appears when there is
            something to choose (V2 E13 · S6). */}
        {[
          ["meetingTypeId", "Tipo", types],
          ["templateId", "Plantilla", templates],
        ]
          .filter(([, , items]) => (items as CatalogItem[]).length > 0)
          .map(([name, label, items]) => (
            <label className="field" key={name as string}>
              {label as string}
              <select
                aria-label={String(label)}
                name={name as string}
                {...input(String(name))}
              >
                <option value="">Sin {String(label).toLowerCase()}</option>
                {(items as CatalogItem[]).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              {fieldError(String(name))}
            </label>
          ))}
        {templates.length === 0 && (
          <p className="muted">
            Todavía no hay plantillas.{" "}
            <Link href="/cronograma/catalogos">Crear una plantilla</Link>
          </p>
        )}
        {values.templateId && (
          <fieldset className="field">
            <legend>Indicaciones de la plantilla</legend>
            <label>
              <input
                type="radio"
                name="indications"
                value="copy"
                defaultChecked
                disabled={pending}
              />{" "}
              Copiarlas
            </label>
            <label>
              <input
                type="radio"
                name="indications"
                value="empty"
                disabled={pending}
              />{" "}
              Empezar vacías
            </label>
            <small>
              Las tareas de las áreas se copian siempre, sin personas asignadas.
            </small>
          </fieldset>
        )}
        <label className="field">
          <RequiredLabel>Título</RequiredLabel>
          <input
            aria-label="Título"
            name="title"
            {...input("title")}
            required
            maxLength={200}
          />
          {fieldError("title")}
        </label>
        <label className="field">
          <RequiredLabel>Fecha</RequiredLabel>
          <input
            type="date"
            aria-label="Fecha"
            name="date"
            {...input("date")}
            required
          />
          {fieldError("date")}
        </label>
        <label className="field">
          <RequiredLabel>Hora de inicio</RequiredLabel>
          <input
            type="time"
            aria-label="Hora de inicio"
            name="startLocalTime"
            {...input("startLocalTime")}
            required
          />
          {fieldError("startLocalTime")}
        </label>
        {state.fieldErrors?.pastDue && (
          <fieldset className="field">
            <legend>Plazos de la plantilla que ya pasaron</legend>
            <label>
              <input
                type="radio"
                name="pastDue"
                value="none"
                defaultChecked
                disabled={pending}
              />{" "}
              Sin plazo
            </label>
            <label>
              <input
                type="radio"
                name="pastDue"
                value="date"
                disabled={pending}
              />{" "}
              Usar esta fecha límite para todas
            </label>
            <input
              type="date"
              name="pastDueDate"
              aria-label="Nueva fecha límite"
              disabled={pending}
            />
          </fieldset>
        )}
        {state.fieldErrors?.overlap && (
          <label className="field">
            <input type="checkbox" name="ack" value="yes" disabled={pending} />{" "}
            Crear igual
          </label>
        )}
        {/* The only zone is Buenos Aires: sent as a fixed value, not asked. */}
        <input type="hidden" name="timezone" value={DEFAULT_TIMEZONE} />
        <label className="field">
          Repetir cada semana hasta (opcional)
          <input
            type="date"
            aria-label="Repetir cada semana hasta (opcional)"
            name="repeatUntil"
            min={values.date || undefined}
            {...input("repeatUntil")}
          />
          {fieldError("repeatUntil")}
          <small>Crea hasta 12 reuniones iguales, una por semana.</small>
        </label>
        {[["seriesId", "Serie", series]]
          .filter(([, , items]) => (items as CatalogItem[]).length > 0)
          .map(([name, label, items]) => (
            <label className="field" key={name as string}>
              {label as string}
              <select
                aria-label={String(label)}
                name={name as string}
                {...input(String(name))}
              >
                <option value="">Sin {String(label).toLowerCase()}</option>
                {(items as CatalogItem[]).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              {fieldError(String(name))}
            </label>
          ))}
        {state.message && (
          <p className="form-message error" role="alert" tabIndex={-1}>
            {state.message}
          </p>
        )}
        <Button disabled={pending}>
          {pending ? "Creando…" : "Crear borrador"}
        </Button>
      </form>
    </section>
  );
}
