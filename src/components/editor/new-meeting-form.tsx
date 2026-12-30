"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useFormFeedback } from "@/components/form-feedback";
import type { FormResult } from "@/lib/ux-forms";
import { ChevronLeft } from "lucide-react";
import { useEffect, useRef, useState, useActionState } from "react";
import { unstable_rethrow } from "next/navigation";
import { createMeeting } from "@/app/(interno)/cronograma/actions";
import { Button } from "@/components/ui/button";
import { DEFAULT_TIMEZONE, type CatalogItem } from "@/lib/editor/model";
import {
  CreationCheck,
  SameDayNotice,
} from "@/components/editor/creation-check";
import { CopyParts } from "@/components/editor/copy-parts";
import {
  BaseAnswersNote,
  useBaseAnswers,
} from "@/components/editor/base-answers";
import {
  CreationProblem,
  DayProgramNotice,
  DuplicateChoice,
  PastDueChoice,
  WarningChoice,
} from "@/components/editor/creation-notices";
import { EXAMPLE_TEMPLATE } from "@/lib/editor/template-form";
import { NewMeetingOptions } from "@/components/editor/new-meeting-options";
import {
  NewMeetingSource,
  type Path,
  type UsualMeeting,
} from "@/components/editor/new-meeting-source";
import { NewMeetingTeams } from "@/components/editor/new-meeting-teams";
import { useNewMeetingTour } from "@/components/tour/new-meeting-tour";
import { useMeetingDay } from "@/components/editor/use-meeting-day";
import {
  type Step,
  TYPED_IS_LOST,
  useNewMeetingBack,
} from "@/components/editor/use-new-meeting-back";
import { UnsavedGuard } from "@/components/ui/unsaved-fields";
import { defaultCopyOptions } from "@/lib/editor/model";
import { argentinaDate } from "@/lib/schedule-list";
import { weekdayDateLabel } from "@/lib/date-label";
import {
  type BlankProposal,
  proposedBaseDate,
  proposedCopyDate,
  type PreviousMeeting,
  canLeaveWhenStep,
  stampAttempt,
  UNCONFIRMED_COPY,
  UNCONFIRMED_CREATION,
  type CreateAttempt,
} from "@/lib/new-meeting";

export { NewRehearsalForm } from "@/components/editor/new-rehearsal-form";

/**
 * Los pasos que sigue la reunión que se crea (flujo del 25/11/2026, decidido):
 * Programa · Personas · Publicar. Acá todavía no hay estado que mostrar: la
 * reunión no existe hasta que se crea.
 */
const MEETING_STEPS = ["Programa", "Personas", "Publicar"] as const;
export const MEETING_STEPS_LABEL = MEETING_STEPS.join(" · ");

const DEFAULT_START = "10:00";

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
  example = false,
  startWithExample = false,
  startTour = false,
}: {
  /** The ready-made example, offered while the church has no template. */
  example?: boolean;
  /** Opens on the date of the example: that was already chosen, in Ajustes. */
  startWithExample?: boolean;
  /** Opens with the tour going: it was asked for in «Más › Ayuda». */
  startTour?: boolean;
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
    // Copying and «Repetir cada semana» carry no attempt id: a retry could
    // create them twice, so an unanswered one sends the person to look first.
    if (data.get("copySource") || data.get("repeatUntil"))
      return keepOnFailure<FormResult>(createMeeting, () => ({
        message: UNCONFIRMED_COPY,
      }))(previousState, data);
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
    title: startWithExample ? EXAMPLE_TEMPLATE.name : "",
    date: defaultDate ?? "",
    startLocalTime: DEFAULT_START,
    meetingTypeId: "",
    seriesName: "",
    templateId: "",
    baseId: "",
    copySource: "",
    repeatUntil: "",
  });
  const [step, setStep] = useState<Step>(startWithExample ? "when" : "source");
  const [path, setPath] = useState<Path | null>(
    startWithExample ? "example" : null,
  );
  // Something written by hand that leaving would lose.
  const [typed, setTyped] = useState(false);
  const leaveDialog = useNewMeetingBack({
    step,
    typed,
    show: setStep,
    discard: () => setTyped(false),
  });
  // What was last picked: going back and picking it again keeps the edits.
  const [picked, setPicked] = useState(startWithExample ? "example:" : "");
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
  const shown = useRef<Step>(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    const form = formRef.current as HTMLFormElement | null;
    const current = form?.querySelector(".new-step:not([hidden])");
    if (current?.contains(document.activeElement)) return;
    current?.querySelector("h2")?.focus();
  }, [step, formRef]);
  const copying = path === "copy";
  // What it brings is already decided: the date is the only question left.
  const oneQuestion = copying || path === "example";
  const tour = useNewMeetingTour({
    step,
    oneQuestion,
    hasTeams: teams.length > 0,
    startNow: startTour,
    answerFrom: state,
  });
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
  const { dayOffer, nextFree, otherThere, there } = useMeetingDay({
    copying,
    step,
    values,
  });
  const baseAnswers = useBaseAnswers(values);
  const input = (name: string) => ({
    ...attrs(name),
    disabled: pending,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setTyped(true);
      setValues((v) => ({ ...v, [name]: e.target.value }));
    },
  });
  /** Takes what the chosen starting point brings and moves to «¿Cuándo?». */
  function choose(next: Path, id = "") {
    setPath(next);
    setStep("when");
    const key = `${next}:${id}`;
    if (key === picked) return;
    setPicked(key);
    setTyped(false);
    const today = argentinaDate(new Date());
    const usual = next === "base" ? bases.find((b) => b.id === id) : undefined;
    const proposal = next === "blank" ? blank : null;
    const from =
      next === "copy" ? previous.find((m) => m.id === id) : undefined;
    setValues((v) => ({
      ...v,
      baseId: usual?.id ?? "",
      copySource: from?.id ?? "",
      title:
        from?.title ??
        (usual
          ? usual.title || usual.name
          : next === "example"
            ? EXAMPLE_TEMPLATE.name
            : ""),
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
  // No «Paso N de M» before a way was chosen, nor when there is one screen.
  const question = (text: string) => (
    <>
      {path && !oneQuestion && step !== "source" && (
        <p className="muted step-count">Paso {count(step)} de 3</p>
      )}
      <h2 tabIndex={-1}>{text}</h2>
    </>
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
  const final = oneQuestion ? "when" : "teams";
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
        example: path === "example",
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
      {step === "source" && tour.offer}
      {leaveDialog}
      {typed && !pending && (
        <UnsavedGuard labels={{ description: TYPED_IS_LOST }} />
      )}
      <section className="auth-form new-meeting">
        <form
          action={action}
          ref={formRef}
          // React resets the form after the action: the selects would fall back
          // to «Sin…» on screen and the next submit would send them empty.
          onReset={(e) => e.preventDefault()}
          // Enter before the last question moves on instead of creating.
          onSubmit={(e) => {
            if (step === final) return tour.leave();
            e.preventDefault();
            if (step === "when") next();
          }}
        >
          <input type="hidden" name="baseId" value={values.baseId} />
          <input type="hidden" name="copySource" value={values.copySource} />
          {path === "example" && (
            <input type="hidden" name="example" value="1" />
          )}
          {/* The only zone is Buenos Aires: sent as a fixed value. */}
          <input type="hidden" name="timezone" value={DEFAULT_TIMEZONE} />

          <NewMeetingSource
            bases={bases}
            basesFailed={basesFailed}
            choose={choose}
            example={example}
            heading={question("¿Desde dónde arrancás?")}
            hidden={step !== "source"}
            open={open}
            previous={previous}
            setOpen={setOpen}
            templates={templates}
          />

          <div className="new-step" hidden={step !== "when"}>
            {question(copying ? "Copiar reunión" : "¿Cuándo?")}
            {copying && source && (
              <p className="muted">
                De «{source.title}» · {weekdayDateLabel(source.date)}
              </p>
            )}
            {path === "example" && (
              <p className="muted">Ejemplo «{EXAMPLE_TEMPLATE.name}»</p>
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
              ) : oneQuestion ? (
                titleField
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
              {base && values.date && <BaseAnswersNote {...baseAnswers} />}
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
            {oneQuestion ? (
              <>
                {problem}
                <PastDueChoice
                  fieldErrors={state.fieldErrors}
                  pending={pending}
                />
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
              <Button type="button" data-tour="when-next" onClick={next}>
                Siguiente
              </Button>
            )}
          </div>

          {!oneQuestion && (
            <div className="new-step" hidden={step !== "teams"}>
              {question("¿Qué equipos participan?")}
              <NewMeetingTeams
                fieldError={fieldError}
                pending={pending}
                proposed={proposed}
                proposedTeams={proposedTeams}
                setTeamIds={setTeamIds}
                teamIds={teamIds}
                teams={teams}
                teamsFailed={teamsFailed}
              />
              <div className="panel field-grid">
                {titleField}
                <NewMeetingOptions
                  fieldError={fieldError}
                  fieldErrors={state.fieldErrors}
                  input={input}
                  pending={pending}
                  series={series}
                  templateId={values.templateId}
                  templates={templates}
                  types={types}
                />
              </div>
              {problem}
              <PastDueChoice
                fieldErrors={state.fieldErrors}
                pending={pending}
              />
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
              Las crean Admin o el Coordinador, en Ajustes de reuniones o desde
              el editor. Las tareas de los equipos se copian siempre, sin
              personas asignadas.
            </dd>
          </dl>
          <Button type="button" variant="outline" onClick={tour.start}>
            Mostrarme paso a paso
          </Button>
        </details>
      </section>
    </>
  );
}
