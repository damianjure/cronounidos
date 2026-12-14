"use client";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { useReviewFocus } from "@/components/use-review-focus";
import Link from "next/link";
import {
  useActionState,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from "react";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";
import { Button } from "@/components/ui/button";
import { useFormFeedback } from "@/components/form-feedback";
import { createPerson } from "@/app/(interno)/personas/create-actions";
import { requestTeamPerson } from "@/app/(interno)/team-person-request-actions";
import type { PersonCreateResult } from "@/lib/person-create-input";
import {
  findPersonMatches,
  type PersonMatchCandidate,
} from "@/lib/person-matches";
import {
  birthdayPartsFromDate,
  buildAccessPayload,
  describeAccess,
  LEVEL_LABEL,
  type AccessLevel,
  type AccessSpecial,
} from "@/lib/person-create-form";
import { describeRole, levelRoleKey } from "@/lib/area-roles";
import { RoleDescriptionView } from "@/components/personas/role-description";
const NOTE_MAX = 280;
export type PersonCreateOptions = {
  teams: {
    id: string;
    name: string;
    active: boolean;
    area_key?: string | null;
  }[];
  roles: {
    id: string;
    name: string;
    team_id: string | null;
    active: boolean;
  }[];
  canContact: boolean;
  canAdmin: boolean;
  // Birthday and note are private data: only Admin writes them at creation.
  canPrivate?: boolean;
  // Directory people the user can see: a new person that looks like one of
  // them is offered as «Usar esta persona» before a duplicate is created.
  people?: PersonMatchCandidate[];
  // Teams this viewer cannot add to directly because they have a Responsable
  // (team id → that person's name): the new person is asked for, not created.
  requestTeams?: Record<string, string>;
};
export function PersonCreatePanel({
  label = "Agregar persona",
  icon,
  ...options
}: PersonCreateOptions & { label?: string; icon?: ReactNode }) {
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const sheet = useDetailStack<string>(
    () =>
      !busy &&
      (!dirty ||
        window.confirm("Hay cambios sin guardar. ¿Querés descartarlos?")),
    () => {
      setDirty(false);
      setBusy(false);
    },
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  return (
    <>
      <Button
        variant={icon ? "default" : "outline"}
        onClick={() => sheet.openRoot("create")}
        aria-label={icon ? label : undefined}
        title={icon ? label : undefined}
      >
        {icon ?? label}
      </Button>
      {sheet.current && (
        <DetailSheet title={label} onClose={() => sheet.close()}>
          <PersonCreateForm
            key={version}
            {...options}
            onDirty={setDirty}
            onBusy={setBusy}
            onCancel={() => sheet.close()}
            onAnother={() => {
              setDirty(false);
              setVersion((v) => v + 1);
            }}
          />
        </DetailSheet>
      )}
    </>
  );
}
type Result = PersonCreateResult & { requested?: boolean };

async function askForPerson(form: FormData): Promise<Result> {
  const data = new FormData();
  data.set("team", String(form.get("requestTeam")));
  data.set("first", String(form.get("firstName") ?? ""));
  data.set("last", String(form.get("lastName") ?? ""));
  data.set("note", String(form.get("requestNote") ?? ""));
  data.set("request", String(form.get("requestId")));
  const { error, success } = await requestTeamPerson({}, data);
  return success
    ? {
        ok: true,
        requested: true,
        message: `Pedido enviado a ${String(form.get("requestName"))}. Te avisamos cuando responda.`,
      }
    : { message: error ?? "No se envió el pedido. Reintentá." };
}

export function PersonCreateForm({
  teams,
  roles,
  canContact,
  canAdmin,
  canPrivate = false,
  people = [],
  requestTeams = {},
  initialValues,
  onDirty,
  onBusy,
  onCancel,
  onAnother,
}: PersonCreateOptions & {
  initialValues?: Partial<{
    firstName: string;
    lastName: string;
    email: string;
    teamIds: string[];
  }>;
  onDirty: (dirty: boolean) => void;
  onBusy: (busy: boolean) => void;
  onCancel: () => void;
  onAnother: () => void;
}) {
  const id = useId();
  const [key] = useState(() => crypto.randomUUID());
  const [values, setValues] = useState({
    firstName: initialValues?.firstName ?? "",
    lastName: initialValues?.lastName ?? "",
    email: initialValues?.email ?? "",
    phone: "",
    active: true,
    accessSpecial: "" as AccessSpecial,
    accessEmail: "",
    birthday: "",
    noYear: false,
    note: "",
  });
  const [levels, setLevels] = useState<Record<string, AccessLevel | "">>({});
  const [selected, setSelected] = useState<
    { teamId: string; roleIds: string[] }[]
  >(() =>
    (initialValues?.teamIds ?? []).map((teamId) => ({ teamId, roleIds: [] })),
  );
  const [requestNote, setRequestNote] = useState("");
  const [confirm, setConfirm] = useState(false);
  const { trigger: reviewTrigger, confirm: reviewConfirm } =
    useReviewFocus(confirm);
  const [state, action, pending] = useActionState(
    async (previous: Result, form: FormData): Promise<Result> => {
      onBusy(true);
      try {
        const result = form.get("requestTeam")
          ? await askForPerson(form)
          : await createPerson(previous, form);
        if (result.ok) onDirty(false);
        return result;
      } finally {
        onBusy(false);
      }
    },
    { message: "" },
  );
  const { ref, attrs, error } = useFormFeedback(state);
  const access = buildAccessPayload({
    canAdmin,
    special: values.accessSpecial,
    levels,
    selectedTeamIds: selected.map((s) => s.teamId),
  });
  const accessEnabled = Boolean(access.special || access.levels.length);
  const teamNames = Object.fromEntries(teams.map((t) => [t.id, t.name]));
  // A team with a Responsable is asked for on its own: the person does not
  // exist yet, so it cannot also be added to another team.
  const requestTeam = selected.find((s) => s.teamId in requestTeams)?.teamId;
  const mixedRequest = Boolean(requestTeam) && selected.length > 1;
  // Why «Guardar e invitar…» is disabled, when the button is offered at all.
  const inviteMissing =
    requestTeam || !canAdmin
      ? ""
      : !accessEnabled
        ? selected.length
          ? "Para invitar, elegí el nivel de acceso."
          : "Para invitar, marcá un equipo o un rol especial."
        : values.accessEmail
          ? ""
          : "Para invitar, falta el correo.";
  const birthdayParts = birthdayPartsFromDate(values.birthday, values.noYear);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const matches = findPersonMatches(people, values);
  const blockedByMatch = matches.length > 0 && !allowDuplicate;
  const update = (name: keyof typeof values, value: string | boolean) => {
    if (name === "firstName" || name === "lastName" || name === "email")
      setAllowDuplicate(false);
    setValues((v) => ({ ...v, [name]: value }));
    setConfirm(false);
    onDirty(true);
    setConfirm(false);
  };
  const text = (
    name: "firstName" | "lastName" | "email" | "phone" | "accessEmail",
    label: string,
    type = "text",
    required = false,
  ) => (
    <div className="field">
      <label htmlFor={`${id}-${name}`}>
        {required ? <RequiredLabel>{label}</RequiredLabel> : label}
      </label>
      <input
        id={`${id}-${name}`}
        name={name}
        type={type}
        required={required}
        maxLength={name === "phone" ? 30 : name.includes("mail") ? 254 : 100}
        autoComplete="off"
        value={values[name]}
        {...attrs(name === "accessEmail" ? "access" : name)}
        onChange={(e) => update(name, e.target.value)}
      />
      {error(name === "accessEmail" ? "access" : name)}
    </div>
  );
  return (
    <form
      ref={ref}
      action={action}
      className="editor-fields person-create-form"
      onReset={(e) => e.preventDefault()}
    >
      <RequiredLegend />
      <input type="hidden" name="requestId" value={key} />
      <input type="hidden" name="teams" value={JSON.stringify(selected)} />
      {state.ok ? (
        <section aria-label="Resultado del alta">
          <p role="status">{state.message}</p>
          <div className="toolbar">
            {!state.requested && (
              <Link
                className="button button-outline"
                href={`/personas?view=personas&person=${state.personId}`}
              >
                Ver persona guardada
              </Link>
            )}
            {canAdmin && state.requestId && (
              <Link
                className="button button-outline"
                href="/personas?view=por-aprobar"
              >
                Revisar o recuperar acceso
              </Link>
            )}
            <Button type="button" onClick={onAnother}>
              Agregar otra persona
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cerrar
            </Button>
          </div>
        </section>
      ) : (
        <>
          <fieldset disabled={pending} className="person-create-section">
            <legend>Datos personales</legend>
            <div className="field-grid">
              {text("firstName", "Nombre", "text", true)}
              {text("lastName", "Apellido", "text", true)}
              {!requestTeam &&
                canContact &&
                text("email", "Correo de contacto", "email")}
              {!requestTeam &&
                canContact &&
                text("phone", "Teléfono de contacto", "tel")}
            </div>
            {!requestTeam && (
              <>
                <p className="muted">
                  Los contactos son opcionales y privados. No crean una cuenta
                  ni envían mensajes.
                </p>
                <label>
                  <input
                    type="checkbox"
                    name="active"
                    checked={values.active}
                    onChange={(e) => update("active", e.target.checked)}
                  />{" "}
                  Persona activa
                </label>
              </>
            )}
          </fieldset>
          {matches.length > 0 && (
            <section className="notice" aria-label="Personas parecidas">
              <h3>¿Ya está en el directorio?</h3>
              <ul>
                {matches.map((m) => (
                  <li key={m.id}>
                    {m.name}{" "}
                    <span className="muted">
                      ({m.reason === "email" ? "mismo correo" : "mismo nombre"})
                    </span>{" "}
                    <Link
                      href={`/personas?view=personas&person=${m.id}`}
                      onClick={() => onCancel()}
                    >
                      Usar esta persona
                    </Link>
                  </li>
                ))}
              </ul>
              {!allowDuplicate && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAllowDuplicate(true)}
                >
                  {requestTeam
                    ? "Pedir de todos modos"
                    : "Crear de todos modos"}
                </Button>
              )}
            </section>
          )}
          <fieldset disabled={pending} className="person-create-section">
            <legend>Equipos y funciones</legend>
            <p className="muted">
              Una persona puede cumplir varias funciones en el mismo equipo. No
              cambian sus permisos de acceso.
            </p>
            {!teams.some((t) => t.active) && (
              <p>
                No hay equipos disponibles. Podés guardar la persona sin equipo.
              </p>
            )}
            {teams
              .filter(
                (t) => t.active || selected.some((s) => s.teamId === t.id),
              )
              .map((team) => {
                const entry = selected.find((s) => s.teamId === team.id);
                return (
                  <section key={team.id} className="person-create-team">
                    <label>
                      <input
                        type="checkbox"
                        checked={Boolean(entry)}
                        disabled={!team.active && !entry}
                        onChange={(e) => {
                          setSelected((list) =>
                            e.target.checked
                              ? [...list, { teamId: team.id, roleIds: [] }]
                              : list.filter((s) => s.teamId !== team.id),
                          );
                          onDirty(true);
                          setConfirm(false);
                        }}
                      />{" "}
                      {team.name}
                      {!team.active ? " (inactivo)" : ""}
                    </label>
                    {team.id in requestTeams && (
                      <p className="muted">Lo habilita su Responsable.</p>
                    )}
                    {entry && !(team.id in requestTeams) && (
                      <fieldset>
                        <legend>Funciones en {team.name}</legend>
                        {roles
                          .filter(
                            (r) =>
                              (r.team_id === null || r.team_id === team.id) &&
                              (r.active || entry.roleIds.includes(r.id)),
                          )
                          .map((role) => (
                            <label
                              key={role.id}
                              className="person-create-function"
                            >
                              <input
                                type="checkbox"
                                checked={entry.roleIds.includes(role.id)}
                                onChange={(e) => {
                                  setSelected((list) =>
                                    list.map((s) =>
                                      s.teamId === team.id
                                        ? {
                                            ...s,
                                            roleIds: e.target.checked
                                              ? [...s.roleIds, role.id]
                                              : s.roleIds.filter(
                                                  (r) => r !== role.id,
                                                ),
                                          }
                                        : s,
                                    ),
                                  );
                                  onDirty(true);
                                  setConfirm(false);
                                }}
                              />{" "}
                              {role.name}
                              {!role.active ? " (inactiva)" : ""}
                            </label>
                          ))}
                        {!roles.some(
                          (r) =>
                            r.active &&
                            (r.team_id === null || r.team_id === team.id),
                        ) && (
                          <p className="muted">
                            Sin funciones activas. Podés agregarlo como
                            integrante.
                          </p>
                        )}
                      </fieldset>
                    )}
                  </section>
                );
              })}
            {error("teams")}
          </fieldset>
          {requestTeam && !mixedRequest && (
            <fieldset disabled={pending} className="person-create-section">
              <input type="hidden" name="requestTeam" value={requestTeam} />
              <input
                type="hidden"
                name="requestName"
                value={requestTeams[requestTeam]}
              />
              <div className="field">
                <label htmlFor={`${id}-request-note`}>Nota (opcional)</label>
                <input
                  id={`${id}-request-note`}
                  name="requestNote"
                  maxLength={500}
                  autoComplete="off"
                  value={requestNote}
                  onChange={(e) => {
                    setRequestNote(e.target.value);
                    onDirty(true);
                  }}
                />
              </div>
            </fieldset>
          )}
          {mixedRequest && (
            <p className="notice" role="status">
              {teamNames[requestTeam!]} tiene Responsable y se pide aparte. Dejá
              marcado solo {teamNames[requestTeam!]}.
            </p>
          )}
          {!requestTeam && canPrivate && (
            <fieldset disabled={pending} className="person-create-section">
              <legend>Cumpleaños y nota</legend>
              <div className="field">
                <label htmlFor={`${id}-birthday`}>Cumpleaños</label>
                <input
                  id={`${id}-birthday`}
                  type="date"
                  value={values.birthday}
                  {...attrs("birthday")}
                  onChange={(e) => update("birthday", e.target.value)}
                />
                {error("birthday")}
              </div>
              <label>
                <input
                  type="checkbox"
                  checked={values.noYear}
                  onChange={(e) => update("noYear", e.target.checked)}
                />{" "}
                No guardar el año
              </label>
              <input
                type="hidden"
                name="birthdayDay"
                value={birthdayParts.day}
              />
              <input
                type="hidden"
                name="birthdayMonth"
                value={birthdayParts.month}
              />
              <input
                type="hidden"
                name="birthdayYear"
                value={birthdayParts.year}
              />
              <div className="field">
                <label htmlFor={`${id}-note`}>Nota interna</label>
                <textarea
                  id={`${id}-note`}
                  name="note"
                  rows={3}
                  maxLength={NOTE_MAX}
                  value={values.note}
                  {...attrs("note")}
                  aria-describedby={[
                    attrs("note")["aria-describedby"],
                    `${id}-note-count`,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onChange={(e) => update("note", e.target.value)}
                />
                <p id={`${id}-note-count`} className="muted">
                  {values.note.length}/{NOTE_MAX} caracteres. Solo la ven Admin,
                  el Coordinador de reunión y el Responsable del equipo.
                </p>
                {error("note")}
              </div>
            </fieldset>
          )}
          {!requestTeam && canAdmin && (
            <fieldset disabled={pending} className="person-create-section">
              <legend>Acceso a Crono US</legend>
              <div className="field">
                <label htmlFor={`${id}-special`}>Rol especial (opcional)</label>
                <select
                  id={`${id}-special`}
                  value={values.accessSpecial}
                  onChange={(e) => update("accessSpecial", e.target.value)}
                >
                  <option value="">Ninguno</option>
                  <option value="consulta">Pastor</option>
                  <option value="admin">Admin</option>
                </select>
                <RoleDescriptionView
                  description={
                    values.accessSpecial === "admin"
                      ? describeRole("admin")
                      : null
                  }
                />
              </div>
              {selected.length > 0 && (
                <fieldset className="person-create-levels">
                  <legend>Nivel de acceso por equipo</legend>
                  {teams
                    .filter((t) => selected.some((s) => s.teamId === t.id))
                    .map((team) => (
                      <div className="field" key={team.id}>
                        <label htmlFor={`${id}-level-${team.id}`}>
                          {team.name}
                        </label>
                        <select
                          id={`${id}-level-${team.id}`}
                          value={levels[team.id] ?? ""}
                          onChange={(e) => {
                            setLevels((l) => ({
                              ...l,
                              [team.id]: e.target.value as AccessLevel | "",
                            }));
                            onDirty(true);
                            setConfirm(false);
                          }}
                        >
                          <option value="">Sin acceso</option>
                          {(Object.keys(LEVEL_LABEL) as AccessLevel[]).map(
                            (level) => (
                              <option key={level} value={level}>
                                {LEVEL_LABEL[level]}
                              </option>
                            ),
                          )}
                        </select>
                        <RoleDescriptionView
                          description={
                            levels[team.id]
                              ? describeRole(
                                  levelRoleKey(
                                    levels[team.id] as AccessLevel,
                                    team.area_key,
                                  ),
                                )
                              : null
                          }
                        />
                      </div>
                    ))}
                </fieldset>
              )}
              <input
                type="hidden"
                name="accessEnabled"
                value={accessEnabled ? "on" : ""}
              />
              <input
                type="hidden"
                name="accessSpecial"
                value={access.special}
              />
              <input
                type="hidden"
                name="accessLevels"
                value={JSON.stringify(access.levels)}
              />
              <p className="muted">
                Guardar persona no envía invitaciones ni aprueba cuentas. El
                acceso queda solicitado hasta la aprobación administrativa.
              </p>
              {accessEnabled &&
                text("accessEmail", "Correo para invitar", "email")}
            </fieldset>
          )}
          {state.message && (
            <p className="form-message error" role="alert" tabIndex={-1}>
              {state.message}
            </p>
          )}
          {blockedByMatch ? (
            <div className="toolbar">
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={onCancel}
              >
                Cancelar
              </Button>
            </div>
          ) : confirm ? (
            <section className="notice" aria-label="Confirmar invitación">
              <h3>Revisar antes de invitar</h3>
              <p>
                Persona: {values.firstName} {values.lastName}. Destinatario:{" "}
                {values.accessEmail}. Acceso pedido:{" "}
                {describeAccess(access, teamNames)}. Con ese mismo correo entra
                directo, sin otra aprobación.
              </p>
              <div className="toolbar">
                <Button
                  ref={reviewConfirm}
                  type="submit"
                  name="intent"
                  value="invite"
                  disabled={pending}
                >
                  {pending ? "Guardando…" : "Confirmar y guardar e invitar"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => setConfirm(false)}
                >
                  Volver sin enviar
                </Button>
              </div>
            </section>
          ) : (
            <div className="toolbar">
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={onCancel}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                name="intent"
                value="save"
                disabled={pending || mixedRequest}
              >
                {requestTeam
                  ? pending
                    ? "Enviando…"
                    : "Pedir alta"
                  : pending
                    ? "Guardando…"
                    : "Guardar persona"}
              </Button>
              {!requestTeam && canAdmin && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending || Boolean(inviteMissing)}
                  aria-describedby={
                    inviteMissing ? `${id}-invite-missing` : undefined
                  }
                  ref={reviewTrigger}
                  onClick={() => setConfirm(true)}
                >
                  Guardar e invitar…
                </Button>
              )}
              {inviteMissing && (
                <p id={`${id}-invite-missing`} className="muted">
                  {inviteMissing}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </form>
  );
}
