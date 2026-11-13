"use client";
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { RequiredLabel } from "@/components/ui/required";
import { useFormFeedback } from "@/components/form-feedback";
import { InvitationActions } from "@/components/directory/access-forms";
import {
  cancelTeamLink,
  createTeamLink,
  inviteTeamMember,
  retryTeamInvitation,
} from "@/app/(interno)/mi-area/invitaciones-actions";
import type { FormResult } from "@/lib/ux-forms";
import { SHARE_NOTE, shareInvitation } from "@/lib/share";
import {
  DELIVERY_NOTE,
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
  roster,
  invitations,
  links,
  canLink,
}: {
  team: string;
  roster: RosterPerson[];
  invitations: InvitationRow[];
  links: LinkRow[];
  canLink: boolean;
}) {
  const id = useId();
  const [invite, inviteAction, inviting] = useActionState(inviteTeamMember, {
    message: "",
  });
  const [link, linkAction, linking] = useActionState(createTeamLink, {
    message: "",
  });
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  const { ref, attrs, error } = useFormFeedback(invite);
  return (
    <section className="panel" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Invitar al equipo</h2>
      <p className="muted">
        Invitás como Integrante a alguien de la lista del equipo.{" "}
        {DELIVERY_NOTE}
      </p>
      {roster.length === 0 ? (
        <p className="muted">
          No hay personas en la lista del equipo para invitar.
        </p>
      ) : (
        <form ref={ref} action={inviteAction} className="editor-fields">
          <input type="hidden" name="team" value={team} />
          <label className="field">
            Persona
            <select name="person" required defaultValue="">
              <option value="" disabled>
                Elegí una persona
              </option>
              {roster.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <div className="field">
            <label htmlFor={`${id}-email`}>
              <RequiredLabel>Correo</RequiredLabel>
            </label>
            <input
              id={`${id}-email`}
              name="email"
              type="email"
              required
              maxLength={254}
              {...attrs("email")}
            />
            {error("email")}
          </div>
          <Button type="submit" disabled={inviting}>
            {inviting ? "Procesando…" : "Invitar"}
          </Button>
          {notice(invite)}
        </form>
      )}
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
