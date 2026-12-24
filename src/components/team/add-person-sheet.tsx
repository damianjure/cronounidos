"use client";
import { useId, useRef, useState, useTransition } from "react";
import { ChevronRight, Plus } from "lucide-react";
import {
  addTeamPerson,
  joinTeamAccount,
  type NewTeamPerson,
} from "@/app/(interno)/mi-area/invitaciones-actions";
import {
  ALL_PILLS_MAX,
  matchOptions,
  PillPicker,
} from "@/components/pick/pill-picker";
import { InvitePersonForm } from "@/components/team/invite-person-form";
import { InviteLink } from "@/components/team-invitations";
import { Button } from "@/components/ui/button";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";
import { UnsavedFields } from "@/components/ui/unsaved-fields";
import { splitName, type TeamPersonRow } from "@/lib/team-people";

const EMPTY = { firstName: "", lastName: "", email: "" };
const SHOWN = 8;
const UNCONFIRMED =
  "No pudimos confirmar el cambio. Revisá la conexión y la lista del equipo antes de reintentar.";
const joined = (name: string, team: string) => `${name} se sumó a ${team}.`;
const invitedText = (email: string, existing?: boolean) =>
  existing
    ? "Ya tiene cuenta: ve el acceso la próxima vez que entre."
    : `Invitación enviada a ${email}.`;

/**
 * «Agregar persona» (plan «bajar toques», tanda 2): one search over whoever the
 * team can add or invite, and a new person with functions and invitation in a
 * single step. What was typed lives here, so going back does not lose it.
 */
export function AddPersonSheet({
  team,
  teamName,
  people,
  roles,
  canCreate,
}: {
  team: string;
  teamName: string;
  people: TeamPersonRow[];
  roles: { id: string; name: string }[];
  /** Only the team's Responsable and Admin load new people. */
  canCreate: boolean;
}) {
  // «search», «new», «link», or the id of the person being invited.
  const sheet = useDetailStack<string>(undefined, undefined, true);
  const formId = useId();
  const [pending, start] = useTransition();
  const [query, setQuery] = useState("");
  const [person, setPerson] = useState(EMPTY);
  const [picked, setPicked] = useState<string[]>([]);
  const [invite, setInvite] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const [saved, setSaved] = useState<NewTeamPerson["saved"]>();
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(
    null,
  );
  const status = useRef<HTMLDivElement>(null);

  const text = query.trim();
  const actionable = people.filter((p) => p.action);
  // A short list is offered whole; a long one, only while typing.
  const rows = text
    ? matchOptions(people, text, SHOWN)
    : actionable.length <= ALL_PILLS_MAX
      ? actionable
      : [];
  const view = sheet.current;
  const invited = people.find((p) => p.id === view);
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
  };
  const join = (row: TeamPersonRow) =>
    start(async () => {
      const ok = await joinTeamAccount({ team, user: row.id }).catch(
        () => null,
      );
      if (ok) say(joined(row.name, teamName));
      else say(ok === null ? UNCONFIRMED : "No se pudo sumar.", true);
    });
  const load = (allowDuplicate = false) =>
    start(async () => {
      const email = invite ? person.email.trim() : null;
      const result = await addTeamPerson({
        team,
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
      clear();
      setQuery("");
      sheet.back();
      say(
        [
          joined(name, teamName),
          email && invitedText(email, result.existingAccount),
        ]
          .filter(Boolean)
          .join(" "),
      );
    });
  const field = (name: keyof typeof EMPTY) => ({
    value: person[name],
    onChange: (event: { target: { value: string } }) => {
      setPerson((value) => ({ ...value, [name]: event.target.value }));
      setDuplicate(false);
    },
  });
  const title =
    view === "new"
      ? `Persona nueva en ${teamName}`
      : view === "link"
        ? "Enlace o QR"
        : invited
          ? `Invitar a ${invited.name}`
          : `Agregar a ${teamName}`;
  return (
    <>
      <button
        type="button"
        className="button button-outline add-person-trigger"
        aria-haspopup="dialog"
        onClick={() => {
          setSaid(null);
          sheet.openRoot("search");
        }}
      >
        <Plus size={18} aria-hidden="true" />
        Agregar persona
      </button>
      {view && (
        <DetailSheet
          title={title}
          frameKey={view}
          onBack={view === "search" ? undefined : sheet.back}
          onClose={() => sheet.close()}
          footer={
            view === "new" ? (
              <Button type="submit" form={formId} disabled={pending}>
                {pending
                  ? "Guardando…"
                  : saved
                    ? "Reintentar"
                    : invite
                      ? "Agregar e invitar"
                      : "Agregar al equipo"}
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
                    onClick={() => load(true)}
                  >
                    Es otra persona
                  </Button>
                )}
              </div>
            )}
            {view === "new" ? (
              <form
                id={formId}
                className="stack add-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!pending) load();
                }}
              >
                <UnsavedFields />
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
                {roles.length > 0 && !saved?.functions && (
                  <PillPicker
                    options={roles}
                    value={picked}
                    onChange={setPicked}
                    legend="Funciones (opcional)"
                    legendClassName="field-label"
                    searchLabel="Buscar función"
                    placeholder="Escribí una función"
                    noMatch="Ninguna coincide."
                  />
                )}
                {!saved?.invited && (
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={invite}
                      onChange={(event) => setInvite(event.target.checked)}
                    />
                    Invitarla por correo
                  </label>
                )}
                {invite && !saved?.invited && (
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
                      Entra como Integrante.
                    </span>
                  </div>
                )}
              </form>
            ) : view === "link" ? (
              <InviteLink team={team} teamName={teamName} />
            ) : invited ? (
              <InvitePersonForm
                key={invited.id}
                team={team}
                person={invited.id}
                onInvited={(email, result) => {
                  sheet.back();
                  say(invitedText(email, result.existingAccount));
                }}
              />
            ) : (
              <>
                <label className="field">
                  {canCreate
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
                        {row.action === "join" && (
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={`Sumar a ${row.name}`}
                            disabled={pending}
                            onClick={() => join(row)}
                          >
                            Sumar
                          </Button>
                        )}
                        {row.action === "invite" && (
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={`Invitar a ${row.name}`}
                            onClick={() => {
                              setSaid(null);
                              sheet.push(row.id);
                            }}
                          >
                            Invitar
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {canCreate && text.length >= 2 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      // A person left half saved is not the next one.
                      if (saved) clear();
                      setPerson((value) => ({ ...value, ...splitName(text) }));
                      setDuplicate(false);
                      setSaid(null);
                      sheet.push("new");
                    }}
                  >
                    + Cargar a «{text}»
                  </Button>
                )}
                <ul className="directory-list tap-list">
                  <li className="tap-row">
                    <button
                      type="button"
                      onClick={() => {
                        setSaid(null);
                        sheet.push("link");
                      }}
                    >
                      <span className="tap-row-text">
                        <strong>Enlace o QR</strong>
                      </span>
                      <ChevronRight
                        size={18}
                        aria-hidden="true"
                        className="tap-row-arrow"
                      />
                    </button>
                  </li>
                </ul>
              </>
            )}
          </div>
        </DetailSheet>
      )}
    </>
  );
}
