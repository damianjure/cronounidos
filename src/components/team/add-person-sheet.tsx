"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { ChevronRight, Plus } from "lucide-react";
import { loadAddPeople } from "@/app/(interno)/agregar-persona-actions";
import {
  addTeamPerson,
  joinTeamAccount,
  type NewTeamPerson,
} from "@/app/(interno)/mi-area/invitaciones-actions";
import { joinTeam } from "@/app/(interno)/personas/new-team-actions";
import { askTeamPerson } from "@/app/(interno)/team-person-request-actions";
import { addCount, MemberChoices } from "@/components/directory/member-choices";
import {
  PersonCreateForm,
  type PersonCreateOptions,
} from "@/components/directory/person-create-panel";
import {
  ALL_PILLS_MAX,
  matchOptions,
  PillPicker,
} from "@/components/pick/pill-picker";
import { ProgramInvitations } from "@/components/program-invitations";
import { InvitePersonForm } from "@/components/team/invite-person-form";
import { InviteLink } from "@/components/team-invitations";
import { Button } from "@/components/ui/button";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { UnsavedFields } from "@/components/ui/unsaved-fields";
import { useGuardedStack } from "@/components/ui/use-guarded-stack";
import {
  confirmerOf,
  splitName,
  type AddableTeam,
  type AddPeople,
  type AddRow,
} from "@/lib/add-person";
import { findPersonMatches } from "@/lib/person-matches";
import type { AccessOption } from "@/lib/program-invites";

const EMPTY = { firstName: "", lastName: "", email: "", note: "" };
const SHOWN = 8;
const ACCESS = "Invitar a Pastor o Responsable";
const UNCONFIRMED =
  "No pudimos confirmar el cambio. Revisá la conexión y la lista del equipo antes de reintentar.";
const joined = (name: string, team: string) => `${name} se sumó a ${team}.`;
const invitedText = (email: string, existing?: boolean) =>
  existing
    ? "Ya tiene cuenta: ve el acceso la próxima vez que entre."
    : `Invitación enviada a ${email}.`;

/**
 * «Agregar persona»: the one way to add people (29/12/2026). The team says
 * whether this account adds directly or asks its Responsable (or Admin) to
 * confirm; the database decides again on every write. What was typed lives
 * here, so going back does not lose it.
 */
export function AddPersonSheet({
  teams,
  team: fixed,
  icon,
  access,
  full,
}: {
  teams: AddableTeam[];
  /** Opened from one team: it is not asked. */
  team?: string;
  /** Draws the button as this icon. */
  icon?: ReactNode;
  /** Coordinación: a Pastor, or who leads a team it runs. */
  access?: { people: { id: string; name: string }[]; options: AccessOption[] };
  /** The long form, for whoever may create people in the directory. */
  full?: PersonCreateOptions;
}) {
  const only = fixed ?? (teams.length === 1 ? teams[0].id : "");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  // «search», «new», «link», «many», «access», «full», or a row's id.
  const sheet = useGuardedStack<string>(() => dirty, {
    busy,
    onDiscard: () => setDirty(false),
    stays: true,
  });
  const formId = useId();
  const [pending, start] = useTransition();
  const [teamId, setTeamId] = useState(only);
  const [loaded, setLoaded] = useState<(AddPeople & { team: string }) | null>(
    null,
  );
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [person, setPerson] = useState(EMPTY);
  const [picked, setPicked] = useState<string[]>([]);
  const [many, setMany] = useState<string[]>([]);
  const [invite, setInvite] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const [saved, setSaved] = useState<NewTeamPerson["saved"]>();
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(
    null,
  );
  const [version, setVersion] = useState(0);
  const status = useRef<HTMLDivElement>(null);
  /** The team whose people were asked for last: an older answer is dropped. */
  const wanted = useRef("");
  /** One request however many retries; other data is another request. */
  const request = useRef<string>(undefined);

  // Closing the tab with the long form half filled asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (!teams.length && !full && !access) return null;

  const team = teams.find((t) => t.id === teamId);
  const asking = team?.mode === "ask";
  const people = loaded && loaded.team === teamId ? loaded.rows : null;
  const text = query.trim();
  const actionable = (people ?? []).filter((p) => p.action);
  // A short list is offered whole; a long one, only while typing.
  const rows = text
    ? matchOptions(people ?? [], text, SHOWN)
    : actionable.length <= ALL_PILLS_MAX
      ? actionable
      : [];
  const listable = actionable.filter((p) => p.person && !p.inTeam && !asking);
  const view = sheet.current;
  const chosen = people?.find((p) => p.id === view);
  // The only question left for someone on the list without an account.
  const mustEmail = Boolean(asking && chosen?.inTeam && !chosen.account);
  const emailOn = invite || mustEmail;

  const load = async (id: string) => {
    const next = teams.find((t) => t.id === id);
    wanted.current = id;
    setFailed(false);
    if (!next) return;
    const { mode, invite } = next;
    const found = await loadAddPeople({ id, mode, invite }).catch(() => null);
    if (wanted.current !== id) return;
    if (found) setLoaded({ ...found, team: id });
    else setFailed(true);
  };
  const say = (message: string, bad = false) => {
    setSaid({ text: message, bad });
    // The tapped button may be gone: keep the focus inside the sheet.
    requestAnimationFrame(() => status.current?.focus());
  };
  const clear = () => {
    setPerson(EMPTY);
    setPicked([]);
    setInvite(false);
    setDuplicate(false);
    setSaved(undefined);
    request.current = undefined;
  };
  const go = (frame: string) => {
    setSaid(null);
    setDuplicate(false);
    sheet.push(frame);
  };
  const chooseTeam = (id: string) => {
    setTeamId(id);
    setSaid(null);
    setMany([]);
    clear();
    void load(id);
  };
  /** Back to the search with what happened, and the people read again. */
  const finish = (message: string) => {
    clear();
    setQuery("");
    sheet.back();
    say(message);
    void load(teamId);
  };
  const addRow = (row: AddRow) =>
    start(async () => {
      const ok = await (
        row.action === "join" && row.user
          ? joinTeamAccount({ team: teamId, user: row.user })
          : joinTeam({ team: teamId, people: row.person ? [row.person] : [] })
      ).catch(() => null);
      if (!ok)
        return say(ok === null ? UNCONFIRMED : "No se pudo sumar.", true);
      say(joined(row.name, team!.name));
      await load(teamId);
    });
  const addMany = () =>
    start(async () => {
      const ok = await joinTeam({ team: teamId, people: many }).catch(
        () => null,
      );
      if (!ok)
        return say(ok === null ? UNCONFIRMED : "No se pudo sumar.", true);
      const count = many.length;
      setMany([]);
      finish(
        count === 1
          ? joined(
              people?.find((p) => p.person === many[0])?.name ?? "1 persona",
              team!.name,
            )
          : `${count} personas se sumaron a ${team!.name}.`,
      );
    });
  const create = (allowDuplicate: boolean) =>
    start(async () => {
      const email = invite ? person.email.trim() : null;
      const result = await addTeamPerson({
        team: teamId,
        create: team?.create ?? undefined,
        firstName: person.firstName,
        lastName: person.lastName,
        email,
        roles: picked,
        allowDuplicate,
        saved,
      }).catch(() => null);
      if (!result) return say(UNCONFIRMED, true);
      setDuplicate(!result.ok && Boolean(result.duplicate));
      if (!result.ok) {
        if (result.saved) setSaved(result.saved);
        return say(result.message, true);
      }
      const name = `${person.firstName.trim()} ${person.lastName.trim()}`;
      finish(
        [
          joined(name, team!.name),
          email && invitedText(email, result.existingAccount),
        ]
          .filter(Boolean)
          .join(" "),
      );
    });
  const ask = (allowDuplicate: boolean) => {
    if (
      !chosen &&
      !allowDuplicate &&
      findPersonMatches(
        (people ?? []).map((p) => ({ ...p, email: null })),
        { ...person, email: "" },
      ).length
    ) {
      setDuplicate(true);
      return say("Ya hay alguien con ese nombre: buscalo en la lista.", true);
    }
    request.current ??= crypto.randomUUID();
    const id = request.current;
    start(async () => {
      const result = await askTeamPerson({
        team: teamId,
        person: chosen?.person ?? null,
        firstName: person.firstName,
        lastName: person.lastName,
        note: person.note,
        email: emailOn && !chosen?.account ? person.email : null,
        request: id,
      }).catch(() => null);
      if (!result?.success)
        return say(
          result?.error ??
            "No sabemos si salió el pedido. Reintentá: no se duplica.",
          true,
        );
      finish(
        `Pedido enviado. Te avisamos cuando responda ${confirmerOf(team!)}.`,
      );
    });
  };
  const submit = (allowDuplicate = false) => {
    if (pending) return;
    if (asking) ask(allowDuplicate);
    else create(allowDuplicate);
  };
  const field = (name: keyof typeof EMPTY) => ({
    value: person[name],
    onChange: (event: { target: { value: string } }) => {
      setPerson((value) => ({ ...value, [name]: event.target.value }));
      setDuplicate(false);
      request.current = undefined;
    },
  });
  const inviting = Boolean(chosen && !asking);
  const filling = view === "new" || Boolean(chosen && asking);
  const titles: Record<string, string> = {
    new: `Persona nueva en ${team?.name}`,
    link: "Enlace o QR",
    many: `Sumar a ${team?.name}`,
    access: "Pastor o Responsable",
  };
  const title =
    titles[view ?? ""] ??
    (chosen
      ? `${asking ? "Pedir" : "Invitar"} a ${chosen.name}`
      : fixed && team
        ? `Agregar a ${team.name}`
        : "Agregar persona");
  const more = (frame: string, label: string, detail?: string) => (
    <li className="tap-row" key={frame}>
      <button type="button" onClick={() => go(frame)}>
        <span className="tap-row-text">
          <strong>{label}</strong>
          {detail && <small>{detail}</small>}
        </span>
        <ChevronRight size={18} aria-hidden="true" className="tap-row-arrow" />
      </button>
    </li>
  );
  const others = [
    listable.length > 1 && more("many", "Sumar varias"),
    team?.invite && more("link", "Enlace o QR"),
    access && more("access", ACCESS),
    full &&
      more(
        "full",
        "Cargar con todos los datos",
        full.canAdmin
          ? "Contacto, varios equipos y acceso"
          : "Contacto y varios equipos",
      ),
  ].filter(Boolean);
  return (
    <>
      <button
        type="button"
        className={
          icon
            ? "button button-primary"
            : "button button-outline add-person-trigger"
        }
        aria-haspopup="dialog"
        aria-label={icon ? "Agregar persona" : undefined}
        title={icon ? "Agregar persona" : undefined}
        onClick={() => {
          setSaid(null);
          sheet.openRoot("search");
          if (teamId) void load(teamId);
        }}
      >
        {icon ?? (
          <>
            <Plus size={18} aria-hidden="true" />
            Agregar persona
          </>
        )}
      </button>
      {view && (
        <DetailSheet
          title={title}
          frameKey={view}
          onBack={view === "search" ? undefined : sheet.back}
          onClose={() => void sheet.leave()}
          footer={
            filling ? (
              <Button type="submit" form={formId} disabled={pending}>
                {asking
                  ? pending
                    ? "Enviando…"
                    : "Pedir alta"
                  : pending
                    ? "Guardando…"
                    : saved
                      ? "Reintentar"
                      : invite
                        ? "Agregar e invitar"
                        : "Agregar al equipo"}
              </Button>
            ) : view === "many" ? (
              <Button
                type="button"
                disabled={pending || !many.length}
                onClick={addMany}
              >
                {pending ? "Guardando…" : addCount(many.length)}
              </Button>
            ) : undefined
          }
        >
          <div className="stack add-sheet">
            {said && (
              <div
                ref={status}
                tabIndex={-1}
                className={said.bad ? "notice" : "muted"}
                role={said.bad ? "alert" : "status"}
              >
                <p>{said.text}</p>
                {duplicate && view === "new" && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending}
                    onClick={() => submit(true)}
                  >
                    Es otra persona
                  </Button>
                )}
              </div>
            )}
            {filling && team ? (
              <form
                id={formId}
                className="stack add-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  submit();
                }}
              >
                <UnsavedFields />
                {asking && (
                  <p className="muted">Lo confirma {confirmerOf(team)}.</p>
                )}
                {!chosen && (
                  <>
                    <label className="field">
                      Nombre
                      <input
                        required
                        maxLength={100}
                        autoComplete="off"
                        readOnly={Boolean(saved)}
                        {...field("firstName")}
                      />
                    </label>
                    <label className="field">
                      Apellido
                      <input
                        required
                        maxLength={100}
                        autoComplete="off"
                        readOnly={Boolean(saved)}
                        {...field("lastName")}
                      />
                    </label>
                  </>
                )}
                {!asking &&
                  loaded &&
                  loaded.roles.length > 0 &&
                  !saved?.functions && (
                    <PillPicker
                      options={loaded.roles}
                      value={picked}
                      onChange={setPicked}
                      legend="Funciones (opcional)"
                      legendClassName="field-label"
                      searchLabel="Buscar función"
                      placeholder="Escribí una función"
                      noMatch="Ninguna coincide."
                    />
                  )}
                {!saved?.invited &&
                  !chosen?.account &&
                  !mustEmail &&
                  (asking || team.invite) && (
                    <label className="check-row">
                      <input
                        type="checkbox"
                        checked={invite}
                        onChange={(event) => {
                          setInvite(event.target.checked);
                          request.current = undefined;
                        }}
                      />
                      Invitarla por correo
                    </label>
                  )}
                {emailOn && !saved?.invited && !chosen?.account && (
                  <div className="field">
                    <label htmlFor={`${formId}-email`}>Correo</label>
                    <input
                      id={`${formId}-email`}
                      type="email"
                      required
                      maxLength={254}
                      autoComplete="off"
                      enterKeyHint="send"
                      spellCheck={false}
                      aria-describedby={`${formId}-as`}
                      {...field("email")}
                    />
                    <span className="muted" id={`${formId}-as`}>
                      {asking
                        ? "La invitación sale cuando lo confirme."
                        : "Entra como Integrante."}
                    </span>
                  </div>
                )}
                {asking && (
                  <label className="field">
                    Nota (opcional)
                    <input
                      maxLength={500}
                      autoComplete="off"
                      {...field("note")}
                    />
                  </label>
                )}
              </form>
            ) : view === "link" && team ? (
              <InviteLink team={team.id} teamName={team.name} />
            ) : view === "many" && team ? (
              <MemberChoices
                people={listable.map((p) => ({ id: p.person!, name: p.name }))}
                selected={many}
                onChange={setMany}
              />
            ) : view === "access" && access ? (
              <ProgramInvitations {...access} />
            ) : view === "full" && full ? (
              <PersonCreateForm
                key={version}
                {...full}
                onDirty={setDirty}
                onBusy={setBusy}
                onCancel={() => void sheet.leave()}
                onAnother={() => {
                  setDirty(false);
                  setVersion((v) => v + 1);
                }}
              />
            ) : chosen && inviting ? (
              <InvitePersonForm
                key={chosen.id}
                team={teamId}
                person={chosen.person!}
                onInvited={(email, result) =>
                  finish(invitedText(email, result.existingAccount))
                }
              />
            ) : (
              <>
                {!fixed && teams.length > 1 && (
                  <PillPicker
                    mode="single"
                    allPills
                    options={teams}
                    value={teamId ? [teamId] : []}
                    onChange={([id = ""]) => chooseTeam(id)}
                    legend="Equipo"
                    legendClassName="field-label"
                    searchLabel="Buscar equipo"
                    placeholder="Escribí un equipo"
                    noMatch="Ninguno coincide."
                  />
                )}
                {team && asking && (
                  <p className="muted">Lo confirma {confirmerOf(team)}.</p>
                )}
                {team && failed && (
                  <div className="notice" role="alert">
                    <p>No se pudieron cargar las personas.</p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void load(teamId)}
                    >
                      Reintentar
                    </Button>
                  </div>
                )}
                {team && !people && !failed && (
                  <p className="muted" role="status">
                    Cargando personas…
                  </p>
                )}
                {team && people && (
                  <>
                    <label className="field">
                      {asking || team.create
                        ? "Buscar o escribir el nombre"
                        : "Buscar por nombre"}
                      <input
                        type="search"
                        autoComplete="off"
                        maxLength={200}
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                      />
                    </label>
                    <div aria-live="polite">
                      {text && !rows.length && (
                        <p className="muted">Nadie con ese nombre.</p>
                      )}
                    </div>
                    {rows.length > 0 && (
                      <ul className="add-results">
                        {rows.map((row) => (
                          <li key={row.id}>
                            <span className="add-name">
                              <strong>{row.name}</strong>
                              <small>{row.note}</small>
                            </span>
                            {(row.action === "join" ||
                              row.action === "add") && (
                              <Button
                                type="button"
                                variant="outline"
                                aria-label={`Sumar a ${row.name}`}
                                disabled={pending}
                                onClick={() => addRow(row)}
                              >
                                Sumar
                              </Button>
                            )}
                            {(row.action === "invite" ||
                              row.action === "ask") && (
                              <Button
                                type="button"
                                variant="outline"
                                aria-label={`${row.action === "ask" ? "Pedir" : "Invitar"} a ${row.name}`}
                                onClick={() => {
                                  // What was typed was for somebody else.
                                  clear();
                                  go(row.id);
                                }}
                              >
                                {row.action === "ask" ? "Pedir" : "Invitar"}
                              </Button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    {(asking || team.create) && text.length >= 2 && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          // A person left half saved is not the next one.
                          if (saved) clear();
                          setPerson((value) => ({
                            ...value,
                            ...splitName(text),
                          }));
                          request.current = undefined;
                          go("new");
                        }}
                      >
                        {asking ? "+ Pedir a" : "+ Cargar a"} «{text}»
                      </Button>
                    )}
                  </>
                )}
                {others.length > 0 && (
                  <ul className="directory-list tap-list">{others}</ul>
                )}
              </>
            )}
          </div>
        </DetailSheet>
      )}
      {sheet.dialog}
    </>
  );
}
