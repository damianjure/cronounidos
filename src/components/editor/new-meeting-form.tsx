"use client";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useFormFeedback } from "@/components/form-feedback";
import type { FormResult } from "@/lib/ux-forms";
import { PillPicker } from "@/components/pick/pill-picker";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useActionState,
  useTransition,
} from "react";
import { unstable_rethrow, useRouter } from "next/navigation";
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
import {
  CreationCheck,
  SameDayNotice,
} from "@/components/editor/creation-check";
import { CopyParts } from "@/components/editor/copy-parts";
import { CopySourceCard } from "@/components/editor/copy-source-sheet";
import {
  meetingsOnDay,
  takenMeetingDates,
  type DayMeeting,
} from "@/app/(interno)/cronograma/nueva/preview-actions";
import { defaultCopyOptions } from "@/lib/editor/model";
import { argentinaDate } from "@/lib/schedule-list";
import { weekdayDateLabel } from "@/lib/date-label";
import {
  nextFreeDate,
  WEEKDAY_SHORT,
  type BlankProposal,
  proposedBaseDate,
  proposedCopyDate,
  type PreviousMeeting,
  canLeaveWhenStep,
  stampAttempt,
  UNCONFIRMED_CREATION,
  type CreateAttempt,
} from "@/lib/new-meeting";
import { EXAMPLE_TEMPLATE } from "@/lib/editor/template-form";

/**
 * Los pasos que sigue la reunión que se crea (flujo del 25/11/2026, decidido):
 * Programa · Personas · Publicar. Acá todavía no hay estado que mostrar: la
 * reunión no existe hasta que se crea.
 */
const MEETING_STEPS = ["Programa", "Personas", "Publicar"] as const;
export const MEETING_STEPS_LABEL = MEETING_STEPS.join(" · ");

export type UsualMeeting = {
  id: string;
  name: string;
  weekdays: number[];
  startLocalTime: string;
  title?: string | null;
  meetingTypeId?: string | null;
  templateId?: string | null;
  teamIds?: string[];
};

type Path = "copy" | "base" | "template" | "blank";
type Step = "source" | "when" | "teams";

const DEFAULT_START = "10:00";
const EXAMPLE_ACTIVITIES = EXAMPLE_TEMPLATE.activities.split("\n").length;

export function NewMeetingForm({
  types,
  series,
  templates,
  defaultDate,
  bases = [],
  basesFailed = false,
  previous = [],
  blank = null,
  teams = [],
  teamsFailed = false,
  header,
  intro,
  exampleHref,
}: {
  /** The example template, offered while the church has none of its own. */
  exampleHref?: string;
  defaultDate?: string;
  types: CatalogItem[];
  series: CatalogItem[];
  templates: CatalogItem[];
  bases?: UsualMeeting[];
  basesFailed?: boolean;
  /** The latest of each meeting, for «Copiar la anterior». */
  previous?: PreviousMeeting[];
  /** What «En blanco» brings from the last meeting. */
  blank?: BlankProposal | null;
  teams?: { id: string; name: string }[];
  teamsFailed?: boolean;
  /** The page's «‹ back» and title; the back link gives way to «‹ Atrás». */
  header?: { back: React.ReactNode; title: React.ReactNode };
  /** Shown only on the first question (General / De mi equipo). */
  intro?: React.ReactNode;
}) {
  // The id of the attempt stays while the choices do (UX 1b).
  const attempt = useRef<CreateAttempt | null>(null);
  async function create(
    previousState: FormResult,
    data: FormData,
  ): Promise<FormResult> {
    // Copying and «Repetir cada semana» carry no attempt id.
    if (data.get("copySource") || data.get("repeatUntil"))
      return createMeeting(previousState, data);
    attempt.current = stampAttempt(attempt.current, data);
    try {
      return await createMeeting(previousState, data);
    } catch (error) {
      // The redirect to the new meeting travels as a thrown error.
      unstable_rethrow(error);
      return {
        message: UNCONFIRMED_CREATION,
        fieldErrors: {
          retry: "unconfirmed",
          ...(data.get("pastDue") ? { pastDue: "pastDue" } : {}),
        },
      };
    }
  }
  const [state, action, pending] = useActionState(create, { message: "" });
  const { ref: formRef, attrs, error: fieldError } = useFormFeedback(state);
  const [values, setValues] = useState<Record<string, string>>({
    title: "",
    date: defaultDate ?? "",
    startLocalTime: DEFAULT_START,
    meetingTypeId: "",
    seriesName: "",
    templateId: "",
    baseId: "",
    copySource: "",
    repeatUntil: "",
  });
  const [step, setStep] = useState<Step>("source");
  const [path, setPath] = useState<Path | null>(null);
  // What was last picked: going back and picking it again keeps the edits.
  const [picked, setPicked] = useState("");
  const [open, setOpen] = useState<Path | null>(bases.length ? "base" : null);
  const [options, setOptions] = useState(defaultCopyOptions);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  // A refused date is fixed on «¿Cuándo?», wherever the submit happened.
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    const refused = state.fieldErrors ?? {};
    if (
      ["date", "startLocalTime", "repeatUntil", "baseId"].some(
        (k) => k in refused,
      )
    )
      setStep("when");
  }
  // The button that moved on is hidden now: the new question takes the focus,
  // unless a refused field already has it.
  const shown = useRef<Step>("source");
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    const form = formRef.current as HTMLFormElement | null;
    const current = form?.querySelector(".new-step:not([hidden])");
    if (current?.contains(document.activeElement)) return;
    current?.querySelector("h2")?.focus();
  }, [step, formRef]);
  const copying = path === "copy";
  const total = copying ? 2 : 3;
  // Where the proposal comes from, said only while it is still untouched.
  const proposed = path === "blank" ? blank : null;
  const proposedWhen =
    proposed && values.date && values.startLocalTime === proposed.startLocalTime
      ? values.date === proposed.date
        ? "Próxima fecha libre"
        : values.date === defaultDate
          ? "Hora"
          : null
      : null;
  const proposedTeams =
    !!proposed?.teamIds.length &&
    proposed.teamIds.length === teamIds.length &&
    proposed.teamIds.every((id) => teamIds.includes(id));
  const source = previous.find((m) => m.id === values.copySource);
  const base = bases.find((b) => b.id === values.baseId);
  const outsidePattern =
    !!base &&
    !!values.date &&
    !base.weekdays.includes(new Date(`${values.date}T12:00:00Z`).getUTCDay());
  // Alabanza (S7): lo que ya hay ese día se resuelve con la fecha que el
  // formulario ya tiene, sin que haya que buscarlo: el borrador de Alabanza que
  // Música dejó (para retomarlo) o el programa ya armado.
  const [dayOffer, setDayOffer] = useState<DayOffer | null>(null);
  useEffect(() => {
    let current = true;
    if (!values.date || copying) {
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
  }, [values.date, values.meetingTypeId, copying]);
  // What the chosen day already has, said once under the date. For a copy it
  // also looks for the next free day of the same weekday (decided 17/12/2026).
  const [sameDay, setSameDay] = useState<{
    date: string;
    meetings: DayMeeting[];
  } | null>(null);
  const [freeDay, setFreeDay] = useState<{
    date: string;
    value: string | null;
  } | null>(null);
  const dayDate = step === "source" ? "" : values.date;
  useEffect(() => {
    if (!dayDate) return;
    let current = true;
    meetingsOnDay(dayDate).then(
      (meetings) => current && setSameDay({ date: dayDate, meetings }),
      () => current && setSameDay({ date: dayDate, meetings: [] }),
    );
    return () => {
      current = false;
    };
  }, [dayDate]);
  const there = sameDay?.date === values.date ? sameDay.meetings : [];
  const busyCopy = copying && there.length > 0;
  useEffect(() => {
    if (!busyCopy || !dayDate) return;
    let current = true;
    takenMeetingDates(dayDate).then(
      (taken) =>
        current &&
        setFreeDay({
          date: dayDate,
          value: taken ? nextFreeDate(dayDate, taken) : null,
        }),
      () => current && setFreeDay({ date: dayDate, value: null }),
    );
    return () => {
      current = false;
    };
  }, [busyCopy, dayDate]);
  const nextFree =
    busyCopy && freeDay?.date === values.date ? freeDay.value : null;
  // The day offer already names its meeting: it is not said twice.
  const otherThere = there.filter((m) => m.id !== dayOffer?.meetingId);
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
  /** Takes what the chosen starting point brings and moves to «¿Cuándo?». */
  function choose(next: Path, id = "") {
    setPath(next);
    setStep("when");
    const key = `${next}:${id}`;
    if (key === picked) return;
    setPicked(key);
    const today = argentinaDate(new Date());
    const usual = next === "base" ? bases.find((b) => b.id === id) : undefined;
    const proposal = next === "blank" ? blank : null;
    const from =
      next === "copy" ? previous.find((m) => m.id === id) : undefined;
    setValues((v) => ({
      ...v,
      baseId: usual?.id ?? "",
      copySource: from?.id ?? "",
      title: from?.title ?? (usual ? usual.title || usual.name : ""),
      date:
        defaultDate ??
        (usual
          ? proposedBaseDate(usual.weekdays, today)
          : from
            ? proposedCopyDate(from.date, today)
            : (proposal?.date ?? "")),
      // Another starting point never keeps the previous one's time.
      startLocalTime:
        usual?.startLocalTime ??
        from?.startLocalTime ??
        proposal?.startLocalTime ??
        DEFAULT_START,
      meetingTypeId: types.some((t) => t.id === usual?.meetingTypeId)
        ? (usual?.meetingTypeId ?? "")
        : "",
      templateId:
        next === "template"
          ? id
          : templates.some((t) => t.id === usual?.templateId)
            ? (usual?.templateId ?? "")
            : "",
      repeatUntil: "",
    }));
    setTeamIds(
      (usual?.teamIds ?? proposal?.teamIds ?? []).filter((t) =>
        teams.some((x) => x.id === t),
      ),
    );
  }
  /** «Siguiente»: an invalid field must be fixed before moving on. */
  function next() {
    const form = formRef.current as HTMLFormElement | null;
    if (form && !canLeaveWhenStep(form)) return;
    setStep("teams");
  }
  const count = (n: Step) => (n === "source" ? 1 : n === "when" ? 2 : 3);
  // No «Paso N de M» before a way was chosen, nor for a copy (one screen).
  const question = (text: string) => (
    <>
      {path && !copying && step !== "source" && (
        <p className="muted step-count">
          Paso {count(step)} de {total}
        </p>
      )}
      <h2 tabIndex={-1}>{text}</h2>
    </>
  );
  const card = (
    kind: Path,
    name: string,
    hint: string,
    items?: { id: string; name: string; hint?: string }[],
  ) => (
    <div className="panel source-card">
      <button
        type="button"
        className="source-pick"
        aria-expanded={items ? open === kind : undefined}
        onClick={() =>
          items ? setOpen(open === kind ? null : kind) : choose(kind)
        }
      >
        <strong>{name}</strong>
        <span className="muted">{hint}</span>
      </button>
      {items && (
        <ul className="source-list" hidden={open !== kind}>
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => choose(kind, item.id)}>
                <span>
                  <strong>{item.name}</strong>
                  {item.hint && <span className="muted">{item.hint}</span>}
                </span>
                <span aria-hidden="true" className="muted">
                  ›
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
  const usualCard = basesFailed ? (
    <UsualMeetingsFailed />
  ) : bases.length ? (
    card(
      "base",
      "Reunión habitual",
      "Título, equipos y plantilla",
      bases.map((b) => ({
        id: b.id,
        name: b.name,
        hint: `${b.weekdays.map((d) => WEEKDAY_SHORT[d]).join(", ")} · ${b.startLocalTime}`,
      })),
    )
  ) : (
    <div className="panel source-card">
      <strong>Reunión habitual</strong>
      <span className="muted">No hay reuniones habituales cargadas.</span>
      <Link
        className="button button-outline"
        href="/cronograma/catalogos?volver=nueva"
      >
        Crear una en Ajustes de reuniones
      </Link>
    </div>
  );
  const titleField = (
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
  );
  const problem = <CreationProblem state={state} />;
  const retrying = !!state.fieldErrors?.retry;
  const createLabel = pending
    ? "Creando…"
    : retrying
      ? "Reintentar"
      : `${copying ? "Crear copia" : "Crear borrador"}${there.length ? " igual" : ""}`;
  const final = copying ? "when" : "teams";
  const check = (label: string) => (
    <CreationCheck
      active={step === final}
      request={{
        date: values.date,
        copySource: values.copySource,
        templateId: values.templateId,
        teamIds,
        structure: options.structure,
        responsibles: options.responsibles,
      }}
      teams={teams}
      pending={pending}
      label={label}
    />
  );
  return (
    <>
      {header &&
        (step === "source" ? (
          header.back
        ) : (
          <button
            type="button"
            className="back-link"
            onClick={() =>
              setStep(step === "teams" ? "when" : ("source" as Step))
            }
          >
            <ChevronLeft size={18} aria-hidden="true" />
            Atrás
          </button>
        ))}
      {header?.title}
      {step === "source" && intro}
      <section className="auth-form new-meeting">
        <form
          action={action}
          ref={formRef}
          // React resets the form after the action: the selects would fall back
          // to «Sin…» on screen and the next submit would send them empty.
          onReset={(e) => e.preventDefault()}
          // Enter before the last question moves on instead of creating.
          onSubmit={(e) => {
            if (step === final) return;
            e.preventDefault();
            if (step === "when") next();
          }}
        >
          <input type="hidden" name="baseId" value={values.baseId} />
          <input type="hidden" name="copySource" value={values.copySource} />
          {/* The only zone is Buenos Aires: sent as a fixed value. */}
          <input type="hidden" name="timezone" value={DEFAULT_TIMEZONE} />

          <div className="new-step" hidden={step !== "source"}>
            {question("¿Desde dónde arrancás?")}
            {previous.length > 0 && (
              <CopySourceCard
                rows={previous}
                onPick={(id) => choose("copy", id)}
              />
            )}
            {(bases.length > 0 || basesFailed) && usualCard}
            {templates.length > 0 &&
              card("template", "Plantilla", "Actividades y puestos", templates)}
            {templates.length === 0 && exampleHref && (
              <div className="panel source-card">
                <Link className="source-pick" href={exampleHref}>
                  <strong>Ejemplo «{EXAMPLE_TEMPLATE.name}»</strong>
                  <span className="muted">
                    {EXAMPLE_ACTIVITIES} actividades y sus puestos
                  </span>
                </Link>
              </div>
            )}
            {card("blank", "En blanco", "Sin actividades ni puestos")}
            {bases.length === 0 && !basesFailed && usualCard}
          </div>

          <div className="new-step" hidden={step !== "when"}>
            {question(copying ? "Copiar reunión" : "¿Cuándo?")}
            {copying && source && (
              <p className="muted">
                De «{source.title}» · {weekdayDateLabel(source.date)}
              </p>
            )}
            {proposed && proposedWhen && (
              <p className="muted">
                {proposedWhen}, según «{proposed.from}» ({proposed.when}).
              </p>
            )}
            <div className="panel field-grid">
              <RequiredLegend />
              <div className="date-time-row">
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
              </div>
              {copying ? (
                <>
                  <SameDayNotice
                    there={there}
                    nextFree={nextFree}
                    onMove={(date) => setValues((v) => ({ ...v, date }))}
                  />
                  {titleField}
                  <CopyParts
                    options={options}
                    disabled={pending}
                    onChange={setOptions}
                  />
                </>
              ) : (
                <details
                  className="page-help"
                  open={!!state.fieldErrors?.repeatUntil || undefined}
                >
                  <summary>Repetir cada semana</summary>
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
                </details>
              )}
              {fieldError("baseId")}
              {base && outsidePattern && (
                <small role="status">
                  Esa fecha no es un día habitual de esta reunión.
                </small>
              )}
              {base && values.date && answers.state === "ready" && (
                <small role="status">
                  Se vincularán {answers.total} respuestas ({answers.can}{" "}
                  disponibles, {answers.pending} sin responder).
                </small>
              )}
              {base && values.date && answers.state === "none" && (
                <small role="status">
                  Al crear se suman quienes ya dijeron «puedo» ese día.
                </small>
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
            </div>
            {/* El día ya tiene algo: retomarlo es abrir esa reunión, no crear otra. */}
            <DayProgramNotice offer={dayOffer} />
            {!copying && (
              <SameDayNotice
                there={otherThere}
                nextFree={null}
                onMove={() => undefined}
              />
            )}
            {copying ? (
              <>
                {problem}
                <DuplicateChoice
                  id={state.fieldErrors?.duplicate}
                  pending={pending}
                />
                <WarningChoice
                  fieldErrors={state.fieldErrors}
                  pending={pending}
                />
                {check(createLabel)}
              </>
            ) : (
              <Button type="button" onClick={next}>
                Siguiente
              </Button>
            )}
          </div>

          {!copying && (
            <div className="new-step" hidden={step !== "teams"}>
              {question("¿Qué equipos participan?")}
              {proposedTeams && (
                <p className="muted">Los de «{proposed?.from}».</p>
              )}
              <div className="field">
                {teams.length > 0 ? (
                  <PillPicker
                    legend="Equipos"
                    legendClassName="sr-only"
                    name="teamIds"
                    options={teams}
                    value={teamIds}
                    onChange={setTeamIds}
                    noMatch="Ningún equipo coincide."
                    placeholder="Escribí un equipo"
                    searchLabel="Sumar un equipo"
                  />
                ) : teamsFailed ? (
                  <small role="alert">
                    No se pudieron cargar los equipos. Recargá la página para
                    elegirlos antes de crear la reunión.
                  </small>
                ) : (
                  <small>
                    Todavía no hay equipos activos. Creá el primero en Equipo.{" "}
                    <Link
                      href="/mi-area/equipo"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Crear un equipo
                    </Link>
                  </small>
                )}
                {fieldError("teamIds")}
              </div>
              {proposed && teamIds.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => setTeamIds([])}
                >
                  Desmarcar todos
                </Button>
              )}
              <div className="panel field-grid">
                {titleField}
                <details
                  className="page-help"
                  open={
                    ["meetingTypeId", "templateId", "seriesName"].some(
                      (k) => state.fieldErrors?.[k],
                    ) || undefined
                  }
                >
                  <summary>Más opciones</summary>
                  <div className="field-grid">
                    {/* A selector with only «Sin …» says nothing: it appears
                        when there is something to choose (V2 E13 · S6). */}
                    {[
                      ["meetingTypeId", "Tipo", types],
                      ["templateId", "Plantilla", templates],
                    ]
                      .filter(
                        ([, , items]) => (items as CatalogItem[]).length > 0,
                      )
                      .map(([name, label, items]) => (
                        <label className="field" key={name as string}>
                          {label as string}
                          <select
                            aria-label={String(label)}
                            name={name as string}
                            {...input(String(name))}
                          >
                            <option value="">
                              Sin {String(label).toLowerCase()}
                            </option>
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
                  </div>
                </details>
              </div>
              {problem}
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
              <DuplicateChoice
                id={state.fieldErrors?.duplicate}
                pending={pending}
              />
              <WarningChoice
                fieldErrors={state.fieldErrors}
                pending={pending}
              />
              {check(createLabel)}
            </div>
          )}
        </form>
        <details className="page-help">
          <summary>Cómo funciona</summary>
          <dl className="facts">
            <dt>Después de crearla</dt>
            <dd>{MEETING_STEPS_LABEL}</dd>
            <dt>Reunión habitual</dt>
            <dd>Trae día, hora, título, equipos, plantilla y respuestas.</dd>
            <dt>Plantillas</dt>
            <dd>
              {templates.length === 0 && "Todavía no hay plantillas. "}
              Se crean en Ajustes de reuniones o desde el editor. Las tareas de
              los equipos se copian siempre, sin personas asignadas.
            </dd>
          </dl>
        </details>
      </section>
    </>
  );
}

/**
 * The refresh re-reads the page without remounting the form: what was already
 * chosen stays.
 */
function UsualMeetingsFailed() {
  const router = useRouter();
  const [retrying, startRetry] = useTransition();
  return (
    <div className="panel source-card">
      <strong>Reunión habitual</strong>
      <span className="muted" role="alert">
        No se pudieron cargar las reuniones habituales.
      </span>
      <Button
        type="button"
        variant="outline"
        disabled={retrying}
        onClick={() => startRetry(() => router.refresh())}
      >
        Reintentar
      </Button>
    </div>
  );
}

/**
 * Why nothing opened. «No se creó» is only said when it is certain (boceto J,
 * 13/12/2026).
 */
export function CreationProblem({ state }: { state: FormResult }) {
  if (!state.message) return null;
  const retry = state.fieldErrors?.retry;
  if (!retry)
    return (
      <p className="form-message error" role="alert" tabIndex={-1}>
        {state.message}
      </p>
    );
  return (
    <div className="notice error" role="alert" tabIndex={-1}>
      <strong>
        {retry === "unconfirmed"
          ? "No pudimos confirmar la reunión"
          : "No se creó la reunión"}
      </strong>
      <p>{state.message}</p>
    </div>
  );
}

/** The usual meeting already has one that day: see it or create another. */
function DuplicateChoice({ id, pending }: { id?: string; pending: boolean }) {
  if (!id) return null;
  return (
    <fieldset className="field">
      <legend>Posible reunión duplicada</legend>
      <Link className="button button-outline" href={`/cronograma/${id}`}>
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
      <small>Las respuestas ya vinculadas siguen con la primera reunión.</small>
    </fieldset>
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
