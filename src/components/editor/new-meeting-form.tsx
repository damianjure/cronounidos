"use client";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useFormFeedback } from "@/components/form-feedback";
import { PillPicker } from "@/components/pick/pill-picker";
import Link from "next/link";
import { useEffect, useState, useActionState } from "react";
import {
  baseAnswerSummary,
  createMeeting,
  worshipDayOffer,
} from "@/app/(interno)/cronograma/actions";
import type { DayOffer } from "@/lib/worship/day";
import { createTeamRehearsal } from "@/lib/rehearsal-actions";
import { Button } from "@/components/ui/button";
import { DEFAULT_TIMEZONE, type CatalogItem } from "@/lib/editor/model";
import { rehearsalTitle } from "@/lib/rehearsal";

/**
 * Los pasos que sigue la reunión que se crea (flujo del 25/11/2026, decidido):
 * Programa · Personas · Publicar. Acá todavía no hay estado que mostrar: la
 * reunión no existe hasta que se crea.
 */
const MEETING_STEPS = ["Programa", "Personas", "Publicar"] as const;
export const MEETING_STEPS_LABEL = MEETING_STEPS.join(" · ");

export function NewMeetingForm({
  types,
  series,
  templates,
  defaultDate,
  bases = [],
  teams = [],
  teamsFailed = false,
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
  teams?: { id: string; name: string }[];
  teamsFailed?: boolean;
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
    seriesName: "",
    templateId: "",
    baseId: "",
    repeatUntil: "",
  });
  const base = bases.find((b) => b.id === values.baseId);
  const outsidePattern =
    !!base &&
    !!values.date &&
    !base.weekdays.includes(new Date(`${values.date}T12:00:00Z`).getUTCDay());
  const [teamIds, setTeamIds] = useState<string[]>([]);
  // Alabanza (S7): lo que ya hay ese día se resuelve con la fecha que el
  // formulario ya tiene, sin que haya que buscarlo: el borrador de Alabanza que
  // Música dejó (para retomarlo) o el programa ya armado.
  const [dayOffer, setDayOffer] = useState<DayOffer | null>(null);
  useEffect(() => {
    let current = true;
    if (!values.date) {
      // Sin fecha no hay día que ofrecer: se limpia en el mismo ciclo que la
      // lectura, no en el cuerpo del efecto.
      void Promise.resolve().then(() => current && setDayOffer(null));
    } else {
      worshipDayOffer(values.date, values.meetingTypeId || null).then(
        (result) => current && setDayOffer(result.ok ? result.offer : null),
        () => current && setDayOffer(null),
      );
    }
    return () => {
      current = false;
    };
  }, [values.date, values.meetingTypeId]);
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
  // The usual meeting brings its start time; it stays editable afterwards.
  function chooseBase(id: string) {
    const time = bases.find((b) => b.id === id)?.startLocalTime;
    setValues((v) => ({
      ...v,
      baseId: id,
      startLocalTime: time ?? v.startLocalTime,
    }));
  }
  return (
    <section className="panel auth-form">
      {/* La reunión se arma en tres preguntas: de dónde sale, cuándo es y qué
          equipos participan. Lo demás sigue disponible, pero no es la pregunta. */}
      <form
        action={action}
        ref={formRef}
        // React resets the form after the action: the selects would fall back to
        // «Sin…» on screen and the next submit would send them empty.
        onReset={(e) => e.preventDefault()}
      >
        <RequiredLegend />
        <fieldset className="field">
          <legend>1 · ¿Desde dónde?</legend>
          {bases.length > 0 ? (
            <>
              <select
                aria-label="Reunión habitual"
                name="baseId"
                {...input("baseId")}
                onChange={(e) => chooseBase(e.target.value)}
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
            </>
          ) : (
            <>
              <small>No hay reuniones habituales cargadas.</small>
              <Link
                className="button button-outline"
                href="/cronograma/catalogos?volver=nueva"
              >
                Crear una en Ajustes de reuniones
              </Link>
            </>
          )}
        </fieldset>
        <fieldset className="field">
          <legend>2 · ¿Cuándo?</legend>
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
          {/* El día ya tiene algo: retomarlo es abrir esa reunión, no crear otra. */}
          <DayProgramNotice offer={dayOffer} />
        </fieldset>
        <div className="field">
          {teams.length > 0 ? (
            <PillPicker
              legend="3 · ¿Qué equipos participan?"
              legendClassName=""
              name="teamIds"
              options={teams}
              value={teamIds}
              onChange={setTeamIds}
              noMatch="Ningún equipo coincide."
              placeholder="Escribí un equipo"
              searchLabel="Sumar un equipo"
            />
          ) : (
            <fieldset className="field">
              <legend>3 · ¿Qué equipos participan?</legend>
              {teamsFailed ? (
                <small role="alert">
                  No se pudieron cargar los equipos. Recargá la página para
                  elegirlos antes de crear la reunión.
                </small>
              ) : (
                <small>Todavía no hay equipos activos.</small>
              )}
            </fieldset>
          )}
          {fieldError("teamIds")}
        </div>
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
          Nombre de la serie (opcional)
          <input
            aria-label="Nombre de la serie"
            name="seriesName"
            list="series-names"
            maxLength={120}
            autoComplete="off"
            {...input("seriesName")}
            autoCapitalize="words"
          />
          <datalist id="series-names">
            {series.map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>
          {fieldError("seriesName")}
        </label>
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
          <small>Hasta 12, una por semana.</small>
        </label>
        {state.message && (
          <p className="form-message error" role="alert" tabIndex={-1}>
            {state.message}
          </p>
        )}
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
        <WarningChoice fieldErrors={state.fieldErrors} pending={pending} />
        <Button disabled={pending}>
          {pending ? "Creando…" : "Crear borrador"}
        </Button>
      </form>
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <dl className="facts">
          <dt>Después de crearla</dt>
          <dd>{MEETING_STEPS_LABEL}</dd>
          <dt>Reunión habitual</dt>
          <dd>Trae su horario y sus respuestas.</dd>
          <dt>Plantillas</dt>
          <dd>
            {templates.length === 0 && "Todavía no hay plantillas. "}
            Para crear una, guardá una reunión y elegí «Guardar como plantilla»
            en el editor. Las tareas de los equipos se copian siempre, sin
            personas asignadas.
          </dd>
        </dl>
      </details>
    </section>
  );
}

/** What «Crear igual» confirms, with a link to the meeting already there. */
function WarningChoice({
  fieldErrors,
  pending,
}: {
  fieldErrors?: Record<string, string>;
  pending: boolean;
}) {
  if (!fieldErrors?.overlap) return null;
  return (
    <div className="field">
      {fieldErrors.see && (
        <Link
          className="button button-outline"
          href={`/cronograma/${fieldErrors.see}`}
        >
          Ver
        </Link>
      )}
      <label>
        <input type="checkbox" name="ack" value="yes" disabled={pending} />{" "}
        Crear igual
      </label>
    </div>
  );
}

/**
 * Alabanza (S7) · el aviso del día en «Nueva reunión»: el borrador de Alabanza
 * que Música dejó (para retomarlo), el programa ya armado o el borrador de
 * Coordinación. Se abre en el editor de esa reunión, así que retomar es navegar
 * y no crear: el alta de abajo queda intacta para quien igual quiera una nueva.
 */
export function DayProgramNotice({ offer }: { offer: DayOffer | null }) {
  if (!offer) return null;
  return (
    <div className="notice" role="status" data-day-offer={offer.kind}>
      <strong>{offer.heading}</strong>
      <p>«{offer.title}»</p>
      <Link className="button button-outline" href={offer.href}>
        {offer.action}
      </Link>
      <small>{offer.hint}</small>
    </div>
  );
}

/**
 * Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»): el
 * Responsable crea la reunión de su equipo desde acá, sin el paso «¿Desde
 * dónde?» ni numeración (DECISIONS 04/12/2026). El ensayo es una reunión con `owner_team_id` (11/11) y
 * los equipos elegidos reciben la invitación de «Personas».
 */
export function NewRehearsalForm({
  teams,
  invitable = [],
  invitableFailed = false,
  defaultDate,
}: {
  /** Teams the person leads: the owner of the meeting. */
  teams: { id: string; name: string }[];
  invitable?: { id: string; name: string }[];
  invitableFailed?: boolean;
  defaultDate?: string;
}) {
  const [state, action, pending] = useActionState(createTeamRehearsal, {
    message: "",
  });
  const { ref: formRef, attrs, error: fieldError } = useFormFeedback(state);
  const [teamId, setTeamId] = useState(teams[0]?.id ?? "");
  const others = invitable.filter((team) => team.id !== teamId);
  const ownerName = teams.find((t) => t.id === teamId)?.name ?? "mi equipo";
  const [title, setTitle] = useState(rehearsalTitle(ownerName));
  const [invitees, setInvitees] = useState<string[]>([]);
  const [date, setDate] = useState(defaultDate ?? "");
  const [time, setTime] = useState("20:00");
  // El nombre propuesto sigue al equipo mientras nadie lo escriba a mano.
  function chooseTeam(id: string) {
    const previous = rehearsalTitle(ownerName);
    const nextName = teams.find((t) => t.id === id)?.name ?? "mi equipo";
    setTeamId(id);
    if (title === previous) setTitle(rehearsalTitle(nextName));
    setInvitees((ids) => ids.filter((value) => value !== id));
  }
  return (
    <section className="panel auth-form" aria-label="Reunión de mi equipo">
      <p className="meta-line muted">Armá una reunión para tu equipo.</p>
      <form
        action={action}
        ref={formRef}
        // React resets the form after the action: the selects would fall back to
        // «Sin…» on screen and the next submit would send them empty.
        onReset={(e) => e.preventDefault()}
      >
        <RequiredLegend />
        {teams.length > 1 ? (
          <label className="field">
            Equipo
            <select
              aria-label="Equipo"
              name="teamId"
              value={teamId}
              disabled={pending}
              {...attrs("teamId")}
              onChange={(e) => chooseTeam(e.target.value)}
            >
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
            {fieldError("teamId")}
          </label>
        ) : (
          <input type="hidden" name="teamId" value={teamId} />
        )}
        <fieldset className="field">
          <legend>¿Cuándo?</legend>
          <label className="field">
            <RequiredLabel>Fecha</RequiredLabel>
            <input
              type="date"
              {...attrs("date")}
              name="date"
              aria-label="Fecha"
              aria-describedby="rehearsal-date-hint"
              value={date}
              disabled={pending}
              onChange={(e) => setDate(e.target.value)}
              required
            />
            <span id="rehearsal-date-hint" className="muted">
              Formato día/mes/año.
            </span>
            {fieldError("date")}
          </label>
          <label className="field">
            <RequiredLabel>Hora de inicio</RequiredLabel>
            <input
              type="time"
              name="startLocalTime"
              aria-label="Hora de inicio"
              value={time}
              disabled={pending}
              {...attrs("startLocalTime")}
              onChange={(e) => setTime(e.target.value)}
              required
            />
            {fieldError("startLocalTime")}
          </label>
        </fieldset>
        <div className="field">
          {!invitableFailed && others.length > 0 ? (
            <>
              <PillPicker
                legend="¿A quién invitás?"
                legendClassName=""
                name="inviteTeamIds"
                options={others}
                value={invitees}
                onChange={setInvitees}
                noMatch="Ningún equipo coincide."
                placeholder="Escribí un equipo"
                searchLabel="Sumar un equipo"
              />
              <small>Cada equipo elegido recibe una invitación.</small>
            </>
          ) : (
            <fieldset className="field">
              <legend>¿A quién invitás?</legend>
              {invitableFailed ? (
                <small role="alert">
                  No se pudieron cargar los equipos. Los podés invitar después,
                  desde «Personas».
                </small>
              ) : (
                <small>No hay otros equipos para invitar.</small>
              )}
            </fieldset>
          )}
          {fieldError("inviteTeamIds")}
        </div>
        <label className="field">
          <RequiredLabel>Título</RequiredLabel>
          <input
            aria-label="Título"
            name="title"
            value={title}
            disabled={pending}
            {...attrs("title")}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={200}
          />
          {fieldError("title")}
        </label>
        <input type="hidden" name="timezone" value={DEFAULT_TIMEZONE} />
        {state.message && (
          <p className="form-message error" role="alert" tabIndex={-1}>
            {state.message}
          </p>
        )}
        <WarningChoice fieldErrors={state.fieldErrors} pending={pending} />
        <Button disabled={pending}>
          {pending ? "Creando…" : "Crear reunión de equipo"}
        </Button>
      </form>
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <dl className="facts">
          <dt>Quién la ve</dt>
          <dd>
            Tu equipo y los que acepten la invitación. No aparece en la agenda
            pública.
          </dd>
          <dt>Invitaciones</dt>
          <dd>
            El Responsable de cada equipo la acepta o rechaza desde Inicio.
          </dd>
          <dt>Después de crearla</dt>
          <dd>La editás en la reunión, en modo simple.</dd>
        </dl>
      </details>
    </section>
  );
}
