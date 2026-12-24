"use client";
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { InvitationActions } from "@/components/directory/access-forms";
import { QrInvitation } from "@/components/invitaciones/qr-invitation";
import {
  cancelTeamLink,
  createTeamLink,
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
