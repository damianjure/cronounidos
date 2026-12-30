"use client";
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { LinkShare } from "@/components/invitaciones/link-share";
import { personInvitationText } from "@/lib/share";
import { QrInvitation } from "@/components/invitaciones/qr-invitation";
import { createPersonLink } from "@/app/(interno)/mi-area/invitaciones-actions";

/** One row of `person_link_targets`: a team this record's link may be for. */
export type PersonLinkTarget = {
  person: string;
  team: string;
  name: string;
  areaKey: string | null;
};

/**
 * «Enlace para esta persona» and its QR, for a record without account. The
 * teams offered are the ones the database allows this viewer.
 */
export function PersonLink({
  personName,
  targets,
}: {
  personName: string;
  targets: PersonLinkTarget[];
}) {
  const id = useId();
  const [team, setTeam] = useState(targets[0]?.team ?? "");
  const target = targets.find((t) => t.team === team) ?? targets[0];
  if (!target) return null;
  return (
    <div className="stack-compact">
      <p className="muted">
        La persona entra a esta ficha y conserva sus puestos. Sirve una vez.
      </p>
      {targets.length > 1 && (
        <label className="field" htmlFor={`${id}-team`}>
          Equipo
          <select
            id={`${id}-team`}
            value={target.team}
            onChange={(event) => setTeam(event.target.value)}
          >
            {targets.map((t) => (
              <option key={t.team} value={t.team}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {/* Keyed: a link made for another team is not left on screen. */}
      <TargetLink key={target.team} personName={personName} target={target} />
    </div>
  );
}

function TargetLink({
  personName,
  target,
}: {
  personName: string;
  target: PersonLinkTarget;
}) {
  const [link, action, pending] = useActionState(createPersonLink, {
    message: "",
  });
  return (
    <>
      {/* The team list adds a top margin to every form; here the gap is 8. */}
      <form action={action} className="stack-compact mt-0!">
        <input type="hidden" name="person" value={target.person} />
        <input type="hidden" name="team" value={target.team} />
        {/* Full width like «Mostrar QR»: the team list left-aligns its
            forms and made this one narrower. */}
        <Button
          type="submit"
          variant="outline"
          className="w-full"
          disabled={pending}
        >
          {pending ? "Creando…" : "Enlace para esta persona"}
        </Button>
      </form>
      <QrInvitation
        team={target.team}
        teamName={target.name}
        areaKey={target.areaKey}
        person={{ id: target.person, name: personName }}
      />
      {link.message && (
        <p
          tabIndex={-1}
          className={link.ok ? "form-message" : "form-message error"}
          role={link.ok ? "status" : "alert"}
        >
          {link.message}
        </p>
      )}
      {link.url && (
        <LinkShare
          key={link.url}
          url={link.url}
          text={personInvitationText({
            name: personName,
            team: target.areaKey === "program" ? "Coordinación" : target.name,
            url: link.url,
          })}
        />
      )}
    </>
  );
}
