"use client";
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { RequiredLabel } from "@/components/ui/required";
import { useFormFeedback } from "@/components/form-feedback";
import { ProgramInvitations } from "@/components/program-invitations";
import { teamAccessOptions } from "@/lib/program-invites";
import { findPersonMatches } from "@/lib/person-matches";
import { InvitationActions } from "@/components/directory/access-forms";
import { QrInvitation } from "@/components/invitaciones/qr-invitation";
import {
  cancelTeamLink,
  createTeamLink,
  createTeamPerson,
  retryTeamInvitation,
} from "@/app/(interno)/mi-area/invitaciones-actions";
import { cancelDirectoryInvitation } from "@/app/(interno)/administracion/inline-actions";
import type { FormResult } from "@/lib/ux-forms";
import { SHARE_NOTE, shareInvitation } from "@/lib/share";
import {
  REFERENCE_MAX,
  stateLabel,
  type InvitationState,
} from "@/lib/invitations";

export type InvitationRow = {
  id: string;
  name: string;
  email: string | null;
  state: InvitationState;
  status: string;
  until: string | null;
};
export type LinkRow = {
  id: string;
  state: InvitationState;
  createdAt: string;
  until: string;
  reference?: string | null;
};
export type RosterPerson = { id: string; name: string };

const notice = (state: FormResult) =>
  state.message && (
    <p
      tabIndex={-1}
      className={state.ok ? "form-message" : "form-message error"}
      role={state.ok ? "status" : "alert"}
    >
      {state.message}
    </p>
  );

/** «Invitar por correo»: someone on the team list, or a new person first. */
export function InviteByEmail({
  team,
  teamName,
  roster,
  invitable = roster,
}: {
  team: string;
  teamName: string;
  roster: RosterPerson[];
  /** Who has no account yet; `roster` still finds duplicates by name. */
  invitable?: RosterPerson[];
}) {
  const [chosen, setChosen] = useState<{
    id: string;
    email?: string;
  } | null>(null);
  // Stays mounted once offered, to show the answer to the last invitation.
  const [offered, setOffered] = useState(invitable.length > 0);
  if (!offered && invitable.length > 0) setOffered(true);
  return (
    <>
      {invitable.length === 0 && !offered ? (
        <p className="muted">
          {roster.length === 0
            ? "Primero agregá a la persona."
            : "Nadie del equipo queda sin cuenta o invitación."}
        </p>
      ) : (
        <ProgramInvitations
          key={`${chosen?.id ?? ""}|${chosen?.email ?? ""}`}
          people={invitable}
          options={teamAccessOptions({ id: team, name: teamName })}
          selectedPerson={chosen?.id}
          defaultEmail={chosen?.email}
          bare
        />
      )}
      <NewPerson
        team={team}
        roster={roster}
        invitable={new Set(invitable.map((p) => p.id))}
        listed={invitable.length > 0}
        onPick={(p) => setChosen(p)}
      />
    </>
  );
}

/** «Enlace o QR»: one person, no email needed. */
export function InviteLink({
  team,
  teamName,
}: {
  team: string;
  teamName: string;
}) {
  const id = useId();
  const [link, linkAction, linking] = useActionState(createTeamLink, {
    message: "",
  });
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  return (
    <>
      <p className="muted">Para una sola persona. Vence en 30 días.</p>
      <form action={linkAction} className="editor-fields">
        <input type="hidden" name="team" value={team} />
        <div className="field">
          <label htmlFor={`${id}-ref`}>Referencia o apodo (opcional)</label>
          <input id={`${id}-ref`} name="reference" maxLength={REFERENCE_MAX} />
        </div>
        <Button type="submit" disabled={linking}>
          {linking ? "Creando…" : "Crear enlace"}
        </Button>
      </form>
      {/* Plan 6.3: el mismo enlace de un uso, dibujado como código, con tope
          de 10 minutos y el rol que el servidor permita entregar. */}
      <QrInvitation
        team={team}
        teamName={teamName}
        areaKey={teamName === "Coordinación" ? "program" : null}
      />
      {notice(link)}
      {link.url && (
        <div className="field">
          <label htmlFor={`${id}-url`}>Enlace (se muestra una vez)</label>
          <input id={`${id}-url`} readOnly value={link.url} />
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              navigator.clipboard
                ?.writeText(link.url!)
                .then(() => setCopied(true))
                .catch(() => setCopied(false))
            }
          >
            {copied ? "Copiado" : "Copiar enlace"}
          </Button>{" "}
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              const r = await shareInvitation(link.url!, {
                share:
                  typeof navigator.share === "function"
                    ? (d) => navigator.share(d)
                    : undefined,
                clipboard: navigator.clipboard,
              });
              setShared(r);
            }}
          >
            Compartir
          </Button>
          <p className="muted" role="status">
            {shared === "copied"
              ? "Enlace copiado: pegalo donde quieras enviarlo. "
              : ""}
            {SHARE_NOTE}
          </p>
        </div>
      )}
    </>
  );
}

/** Email invitations and links of this team; nothing when there are none. */
export function InvitationList({
  invitations,
  links,
}: {
  invitations: InvitationRow[];
  links: LinkRow[];
}) {
  const id = useId();
  if (!invitations.length && !links.length) return null;
  return (
    <section className="panel" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Invitaciones</h2>
      <ul className="member-list">
        {invitations.map((r) => (
          <li key={r.id}>
            <strong>{r.name}</strong>{" "}
            <span className="st">{stateLabel[r.state]}</span>
            <p className="muted">
              {r.email ?? "Sin correo"}
              {r.state === "pending" && r.until
                ? ` · vigente hasta el ${r.until}`
                : ""}
            </p>
            {(r.state === "pending" || r.state === "expired") && (
              <InvitationActions id={r.id} />
            )}
            {r.state === "draft" && r.status !== "draft" && (
              <RetryForm id={r.id} />
            )}
            {r.state === "draft" && r.status !== "sending" && (
              <CancelDraftForm id={r.id} />
            )}
          </li>
        ))}
        {links.map((l) => (
          <li key={l.id}>
            {l.reference ? <strong>{l.reference} · </strong> : null}
            Enlace creado el {l.createdAt}{" "}
            <span className="st">{stateLabel[l.state]}</span>
            {l.state === "pending" && (
              <>
                <span className="muted"> · vence el {l.until}</span>
                <CancelLinkForm id={l.id} />
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function RetryForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(retryTeamInvitation, {
    message: "",
  });
  return (
    <form action={action}>
      <input type="hidden" name="requestId" value={id} />
      <Button type="submit" variant="outline" disabled={pending}>
        Reintentar envío
      </Button>
      {notice(state)}
    </form>
  );
}
/** An invitation that never left can be dropped, not only retried. */
function CancelDraftForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(cancelDirectoryInvitation, {
    message: "",
  });
  return (
    <form action={action}>
      <input type="hidden" name="requestId" value={id} />
      <Button type="submit" variant="outline" disabled={pending}>
        Cancelar invitación
      </Button>
      {notice(state)}
    </form>
  );
}

function CancelLinkForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(cancelTeamLink, {
    message: "",
  });
  return (
    <form action={action}>
      <input type="hidden" name="linkId" value={id} />
      <Button type="submit" variant="outline" disabled={pending}>
        Cancelar enlace
      </Button>
      {notice(state)}
    </form>
  );
}

/** «¿No está en la lista?» (or, with no list, «Agregar a alguien nuevo»): adds a person to this team only; inviting is above. */
function NewPerson({
  team,
  roster,
  invitable,
  listed,
  onPick,
}: {
  team: string;
  roster: RosterPerson[];
  invitable: Set<string>;
  /** Whether the invite list is on screen for the title to point at. */
  listed: boolean;
  onPick: (p: { id: string; email?: string }) => void;
}) {
  const id = useId();
  const [state, action, pending] = useActionState(createTeamPerson, {
    message: "",
  });
  const [values, setValues] = useState({ first: "", last: "", email: "" });
  const { ref, attrs, error } = useFormFeedback(state);
  // Saving refreshes the list: the person just added is not a repeated one.
  const matches = findPersonMatches(
    roster.map((p) => ({ ...p, email: null })),
    { firstName: values.first, lastName: values.last, email: values.email },
    state.personId,
  );
  const set =
    (key: keyof typeof values) => (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [key]: e.target.value }));
  return (
    <details className="panel">
      <summary>
        {listed ? "¿No está en la lista?" : "Agregar a alguien nuevo"}
      </summary>
      <p className="muted">Primero se busca si ya existe.</p>
      {matches.length > 0 && (
        <div className="notice" role="status">
          <p>Ya está en este equipo:</p>
          <ul>
            {matches.map((m) => (
              <li key={m.id}>
                {m.name}{" "}
                {invitable.has(m.id) ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      onPick({ id: m.id, email: values.email || undefined })
                    }
                  >
                    Usar esta persona
                  </Button>
                ) : (
                  <span className="muted">Ya tiene cuenta</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <form ref={ref} action={action} className="editor-fields">
        <input type="hidden" name="team" value={team} />
        <div className="field">
          <label htmlFor={`${id}-first`}>
            <RequiredLabel>Nombre</RequiredLabel>
          </label>
          <input
            id={`${id}-first`}
            name="firstName"
            required
            maxLength={100}
            value={values.first}
            onChange={set("first")}
            {...attrs("firstName")}
          />
          {error("firstName")}
        </div>
        <div className="field">
          <label htmlFor={`${id}-last`}>
            <RequiredLabel>Apellido</RequiredLabel>
          </label>
          <input
            id={`${id}-last`}
            name="lastName"
            required
            maxLength={100}
            value={values.last}
            onChange={set("last")}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-email`}>Correo (opcional)</label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            autoComplete="off"
            enterKeyHint="send"
            spellCheck={false}
            maxLength={254}
            value={values.email}
            onChange={set("email")}
          />
          <p className="muted">Para buscar repetidos e invitar.</p>
        </div>
        {state.duplicate && !state.ok && (
          <label className="field">
            <input type="checkbox" name="allowDuplicate" /> Es otra persona:
            crear de todos modos
          </label>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Agregar al equipo"}
        </Button>
        {notice(state)}
        {state.ok && state.personId && (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              onPick({ id: state.personId!, email: values.email || undefined })
            }
          >
            Invitar a esta persona
          </Button>
        )}
      </form>
    </details>
  );
}
