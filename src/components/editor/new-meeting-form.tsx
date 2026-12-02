"use client";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useFormFeedback } from "@/components/form-feedback";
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

/**
 * Pregunta 3: la selección múltiple de equipos. Elegir suma al final y sacar
 * conserva el orden del resto; el mismo equipo no se repite.
 */
export function toggleTeam(
  selected: string[],
  id: string,
  on: boolean,
): string[] {
  if (!on) return selected.filter((value) => value !== id);
  return selected.includes(id) ? selected : [...selected, id];
}

export function NewMeetingForm({
  types,
  series,
  templates,
  defaultDate,
  bases = [],
  teams = [],
  teamsFailed = false,
  heading,
}: {
  /** Subtítulo de la tarjeta cuando comparte la pantalla con otra. */
  heading?: string;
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
  return (
    <section className="panel auth-form">
      {heading && <h2>{heading}</h2>}
      {/* La reunión se arma en tres preguntas: de dónde sale, cuándo es y qué
          equipos participan. Lo demás sigue disponible, pero no es la pregunta. */}
      <p className="meta-line muted">
        Después de crearla: {MEETING_STEPS_LABEL}
      </p>
      <form action={action} ref={formRef}>
        <RequiredLegend />
        <fieldset className="field">
          <legend>1 · ¿Desde dónde?</legend>
          {bases.length > 0 ? (
            <>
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
              {!base && (
                <small>
                  Una reunión habitual trae su horario y sus respuestas.
                </small>
              )}
            </>
          ) : (
            <small>No hay reuniones habituales cargadas.</small>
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
        <fieldset className="field">
          <legend>3 · ¿Qué equipos participan?</legend>
          {teamsFailed && (
            <small role="alert">
              No se pudieron cargar los equipos. Recargá la página para
              elegirlos antes de crear la reunión.
            </small>
          )}
          {teams.length > 0 && (
            <ul className="detail-list">
              {teams.map((team) => (
                <li key={team.id}>
                  <label className="member-choice">
                    <input
                      type="checkbox"
                      name="teamIds"
                      value={team.id}
                      checked={teamIds.includes(team.id)}
                      disabled={pending}
                      {...attrs("teamIds")}
                      onChange={(e) =>
                        setTeamIds((ids) =>
                          toggleTeam(ids, team.id, e.target.checked),
                        )
                      }
                    />
                    <span>{team.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {!teamsFailed && teams.length === 0 && (
            <small>Todavía no hay equipos activos.</small>
          )}
          {fieldError("teamIds")}
        </fieldset>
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
            Todavía no hay plantillas. Para crear una, guardá una reunión y
            elegí «Guardar como plantilla» en el editor.
          </p>
        )}
        {templates.length === 0 && (
          <Link className="button button-outline" href="/cronograma/catalogos">
            Ver los catálogos
          </Link>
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
              Las tareas de los equipos se copian siempre, sin personas
              asignadas.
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
 * Responsable ve la tarjeta «Reunión de mi equipo» con las **mismas tres
 * preguntas** del alta. El ensayo es una reunión con `owner_team_id` (11/11) y
 * los equipos elegidos en la pregunta 3 reciben la invitación de «Personas».
 */
export function NewRehearsalForm({
  teams,
  defaultDate,
}: {
  teams: { id: string; name: string }[];
  defaultDate?: string;
}) {
  const [state, action, pending] = useActionState(createTeamRehearsal, {
    message: "",
  });
  const { ref: formRef, attrs, error: fieldError } = useFormFeedback(state);
  const [teamId, setTeamId] = useState(teams[0]?.id ?? "");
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
    <section className="panel auth-form" aria-labelledby="ensayo-title">
      <h2 id="ensayo-title">Reunión de mi equipo</h2>
      <p className="meta-line muted">
        Es una reunión solo de tu equipo, no la reunión general de la iglesia.
        La ve tu equipo y los equipos que acepten tu invitación. Después la
        editás en la reunión, en modo simple.
      </p>
      <form action={action} ref={formRef}>
        <RequiredLegend />
        <fieldset className="field">
          <legend>1 · ¿Desde dónde?</legend>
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
          <small>
            Es de {ownerName}: no sale de una reunión habitual y no aparece en
            la agenda pública.
          </small>
        </fieldset>
        <fieldset className="field">
          <legend>2 · ¿Cuándo?</legend>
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
              Formato día/mes/año. Tocá el campo para elegirlo en el calendario.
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
        <fieldset className="field">
          <legend>3 · ¿Qué equipos participan?</legend>
          <ul className="detail-list">
            {teams
              .filter((team) => team.id !== teamId)
              .map((team) => (
                <li key={team.id}>
                  <label className="member-choice">
                    <input
                      type="checkbox"
                      name="inviteTeamIds"
                      value={team.id}
                      checked={invitees.includes(team.id)}
                      disabled={pending}
                      {...attrs("inviteTeamIds")}
                      onChange={(e) =>
                        setInvitees((ids) =>
                          toggleTeam(ids, team.id, e.target.checked),
                        )
                      }
                    />
                    <span>{team.name}</span>
                  </label>
                </li>
              ))}
          </ul>
          <small>
            Los equipos elegidos reciben una invitación: su Responsable la
            acepta o la rechaza desde Inicio.
          </small>
          {fieldError("inviteTeamIds")}
        </fieldset>
        <label className="field">
          <RequiredLabel>Nombre</RequiredLabel>
          <input
            aria-label="Nombre"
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
        <Button disabled={pending}>
          {pending ? "Creando…" : "Crear reunión de equipo"}
        </Button>
      </form>
    </section>
  );
}
