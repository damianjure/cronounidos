"use client";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useFormFeedback } from "@/components/form-feedback";
import Link from "next/link";
import { useEffect, useState, useActionState } from "react";
import {
  baseAnswerSummary,
  createMeeting,
} from "@/app/(interno)/cronograma/actions";
import { Button } from "@/components/ui/button";
import { DEFAULT_TIMEZONE, type CatalogItem } from "@/lib/editor/model";
export function NewMeetingForm({
  types,
  series,
  templates,
  defaultDate,
  bases = [],
}: {
  defaultDate?: string;
  types: CatalogItem[];
  series: CatalogItem[];
  templates: CatalogItem[];
  bases?: {
    id: string;
    name: string;
    weekdays: number[];
    startLocalTime: string;
  }[];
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
    baseId: "",
    repeatUntil: "",
  });
  const base = bases.find((b) => b.id === values.baseId);
  const outsidePattern =
    !!base &&
    !!values.date &&
    !base.weekdays.includes(new Date(`${values.date}T12:00:00Z`).getUTCDay());
  // Answers asked from the base for the chosen date: only when complete and
  // authorized; a failed load says so and offers to retry.
  const [answers, setAnswers] = useState<
    | { state: "idle" }
    | { state: "loading" }
    | { state: "failed" }
    | { state: "none" }
    | { state: "ready"; total: number; can: number; pending: number }
  >({ state: "idle" });
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!values.baseId || !values.date) return;
    let current = true;
    void Promise.resolve().then(
      () => current && setAnswers({ state: "loading" }),
    );
    baseAnswerSummary(values.baseId, values.date).then(
      (r) => {
        if (!current) return;
        if (!r.ok) setAnswers({ state: "failed" });
        else if (!r.summary) setAnswers({ state: "none" });
        else setAnswers({ state: "ready", ...r.summary });
      },
      () => current && setAnswers({ state: "failed" }),
    );
    return () => {
      current = false;
    };
  }, [values.baseId, values.date, reload]);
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
        {bases.length > 0 && (
          <label className="field">
            Reunión habitual (opcional)
            <select
              aria-label="Reunión habitual"
              name="baseId"
              {...input("baseId")}
            >
              <option value="">Sin reunión habitual</option>
              {bases.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} · {b.startLocalTime}
                </option>
              ))}
            </select>
            {fieldError("baseId")}
            {base && outsidePattern && (
              <small role="status">
                La fecha no coincide con los días de esta reunión habitual.
                Podés continuar tras revisarla.
              </small>
            )}
            {base && values.date && answers.state === "ready" && (
              <small role="status">
                Se vincularán {answers.total} respuestas ({answers.can}{" "}
                disponibles, {answers.pending} sin responder).
              </small>
            )}
            {base && values.date && answers.state === "none" && (
              <small role="status">No hay respuestas para esa fecha.</small>
            )}
            {base && values.date && answers.state === "failed" && (
              <small role="alert">
                No se pudieron cargar las respuestas.{" "}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => setReload((n) => n + 1)}
                >
                  Reintentar
                </button>
              </small>
            )}
          </label>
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
        {state.fieldErrors?.duplicate && (
          <fieldset className="field">
            <legend>Posible reunión duplicada</legend>
            <Link
              className="button button-outline"
              href={`/cronograma/${state.fieldErrors.duplicate}`}
            >
              Ver reunión existente
            </Link>
            <Button
              name="forceDuplicate"
              value="yes"
              variant="outline"
              disabled={pending}
            >
              Crear otra reunión
            </Button>
            <Link className="button button-ghost" href="/cronograma">
              Cancelar
            </Link>
            <small>
              Las respuestas ya vinculadas siguen con la primera reunión.
            </small>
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
