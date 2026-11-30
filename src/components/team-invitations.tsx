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

export function TeamInvitations({
  team,
  teamName,
  roster,
  invitations,
  links,
  canLink,
}: {
  team: string;
  teamName: string;
  roster: RosterPerson[];
  invitations: InvitationRow[];
  links: LinkRow[];
  canLink: boolean;
}) {
  const id = useId();
  const [link, linkAction, linking] = useActionState(createTeamLink, {
    message: "",
  });
  const [chosen, setChosen] = useState<{
    id: string;
    email?: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  return (
    <section className="panel" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Invitar al equipo</h2>
      {roster.length === 0 ? (
        <p className="muted">
          No hay personas en la lista del equipo para invitar.
        </p>
      ) : (
        <ProgramInvitations
          key={`${chosen?.id ?? ""}|${chosen?.email ?? ""}`}
          title="Invitar con acceso"
          intro="Invitás como Integrante a alguien de la lista del equipo."
          people={roster}
          options={teamAccessOptions({ id: team, name: teamName })}
          selectedPerson={chosen?.id}
          defaultEmail={chosen?.email}
          open
        />
      )}
      <NewPerson team={team} roster={roster} onPick={(p) => setChosen(p)} />
      <h3>Invitaciones</h3>
      {invitations.length === 0 ? (
        <p className="muted">Todavía no invitaste a nadie a este equipo.</p>
      ) : (
        <ul className="member-list">
          {invitations.map((r) => (
            <li key={r.id}>
              <strong>{r.name}</strong>{" "}
              <span className="pill">{stateLabel[r.state]}</span>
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
            </li>
          ))}
        </ul>
      )}
      {canLink && (
        <>
          <h3>Enlace para Integrantes</h3>
          <p className="muted">
            Un enlace sirve para una sola persona, sin correo previo, y la suma
            como Integrante de este equipo. Abrirlo no lo usa: se usa cuando la
            persona entra con un correo verificado y confirma. Vence a los 30
            días.
          </p>
          <form action={linkAction}>
            <input type="hidden" name="team" value={team} />
            <div className="field">
              <label htmlFor={`${id}-ref`}>Referencia o apodo (opcional)</label>
              <input
                id={`${id}-ref`}
                name="reference"
                maxLength={REFERENCE_MAX}
                placeholder="Para reconocer el enlace en tu lista"
              />
            </div>
            <Button type="submit" variant="outline" disabled={linking}>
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
          {links.length > 0 && (
            <ul className="member-list">
              {links.map((l) => (
                <li key={l.id}>
                  {l.reference ? <strong>{l.reference} · </strong> : null}
                  Enlace creado el {l.createdAt}{" "}
                  <span className="pill">{stateLabel[l.state]}</span>
                  {l.state === "pending" && (
                    <>
                      <span className="muted"> · vence el {l.until}</span>
                      <CancelLinkForm id={l.id} />
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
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

/** «¿No está en la lista?»: adds a person to this team only; inviting is the panel above. */
function NewPerson({
  team,
  roster,
  onPick,
}: {
  team: string;
  roster: RosterPerson[];
  onPick: (p: { id: string; email?: string }) => void;
}) {
  const id = useId();
  const [state, action, pending] = useActionState(createTeamPerson, {
    message: "",
  });
  const [values, setValues] = useState({ first: "", last: "", email: "" });
  const { ref, attrs, error } = useFormFeedback(state);
  const matches = findPersonMatches(
    roster.map((p) => ({ ...p, email: null })),
    { firstName: values.first, lastName: values.last, email: values.email },
  );
  const set =
    (key: keyof typeof values) => (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [key]: e.target.value }));
  return (
    <details className="panel">
      <summary>¿No está en la lista?</summary>
      <p className="muted">
        Agregás a la persona solo a este equipo; después la invitás arriba.
        Antes se busca si ya existe.
      </p>
      {matches.length > 0 && (
        <div className="notice" role="status">
          <p>Ya está en la lista de este equipo:</p>
          <ul>
            {matches.map((m) => (
              <li key={m.id}>
                {m.name}{" "}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    onPick({ id: m.id, email: values.email || undefined })
                  }
                >
                  Usar esta persona
                </Button>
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
          <p className="muted">
            Solo sirve para buscar duplicados y para completar la invitación.
          </p>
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
