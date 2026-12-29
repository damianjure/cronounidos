import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { dateTimeLabel } from "@/lib/date-label";
import type { PositionsBoard } from "@/lib/staffing/board";
import type { Overlap } from "@/lib/staffing/model";
import { postHref } from "@/lib/staffing/replace-links";
import { justifyConflict } from "@/lib/staffing-actions";
import { FoldPanel } from "./fold-panel";
import { BackField, type Back } from "./personas-back";

const when = (at: string) =>
  dateTimeLabel(at, "America/Argentina/Buenos_Aires");

/**
 * The RPC identifies the person and slot kinds, but does not send the slot IDs.
 * Link to the visible matches in this meeting, including the program for parallel activities.
 */
function targets(
  id: string,
  board: PositionsBoard,
  programHref: string,
  conflict: Overlap,
) {
  const { personId, description } = conflict;
  const posts = board.view.teams.flatMap((t) =>
    t.positions.flatMap((p) =>
      p.assignment && p.assignment.personId === personId
        ? [
            {
              href: postHref(id, p.assignment.id, p.id),
              label: `${board.view.closed ? "Ver" : "Reemplazar en"} ${p.role} #${p.index}`,
            },
          ]
        : [],
    ),
  );
  const blocks = new Map(
    board.blockPeople
      .filter((a) => a.personId === personId)
      .map((a) => [a.id, a]),
  );
  const kinds = description.split(" / ");
  const includes = (kind: string) => kinds.length === 1 || kinds.includes(kind);
  const links = includes("Puesto de reunión") ? posts : [];
  if (includes("Actividad principal")) {
    for (const block of blocks.values()) {
      links.push({
        href: `/cronograma/${id}/personas?actividad=${block.id}#actividad-${block.id}`,
        label: `Ver actividad · ${block.roleName}`,
      });
    }
  }
  if (!links.length || kinds.includes("Actividad paralela")) {
    links.push({ href: programHref, label: "Ver el cronograma" });
  }
  return links;
}

/** The kinds come from the database; on screen they carry today's name. */
function overlapLabel(description: string) {
  return description.replaceAll(
    "Actividad paralela",
    "Actividad en simultáneo",
  );
}

function OtherMeeting({ other }: { other: Overlap["otherMeeting"] }) {
  if (!other) return null;
  return (
    <p>
      {other.title && other.startsAt
        ? `Otra reunión: ${other.title} · ${when(other.startsAt)}`
        : "Otra reunión que no podés ver."}
    </p>
  );
}

/** Double bookings against other meetings, with the exception with a reason. */
export function PositionsOverlaps({
  id,
  board,
  back,
  programHref,
  folded = false,
  row = false,
}: {
  id: string;
  board: PositionsBoard;
  back?: Back;
  programHref: string;
  /** Personas: a closed row that says how many are left to review. */
  folded?: boolean;
  /** Personas: the closed row goes inside the list card of accesses. */
  row?: boolean;
}) {
  const { view, overlaps } = board;
  const toReview = overlaps.filter((c) => !c.justification).length;
  const body = (
    <>
      {!overlaps.length && <p>Sin choques de horario detectados.</p>}
      <details className="page-help">
        <summary>Cómo se detectan</summary>
        {view.closed ? (
          <p>
            Choques de horario de las asignaciones finales. La reunión cerrada
            ya no admite cambios.
          </p>
        ) : (
          <p>
            Se compara el borrador de esta reunión con los planes vigentes de
            otras reuniones. Para resolver: reprogramá desde el cronograma,
            reemplazá la persona o dejalo así, con motivo.
          </p>
        )}
      </details>
      <ul className="member-list">
        {overlaps.map((c) => (
          <li key={c.fingerprint}>
            <h3>{c.personName}</h3>
            <p>{overlapLabel(c.description)}</p>
            <p>
              {when(c.startsAt)} — {when(c.endsAt)}
            </p>
            <OtherMeeting other={c.otherMeeting} />
            {targets(id, board, programHref, c).map((target) => (
              <p key={target.href}>
                <Link className="button button-outline" href={target.href}>
                  {target.label}
                </Link>
              </p>
            ))}
            {c.justification ? (
              <p>Excepción registrada: {c.justification}</p>
            ) : c.canExcept && !view.closed ? (
              <details className="fold-form">
                <summary>Dejarlo así, con motivo</summary>
                <ActionForm action={justifyConflict} className="auth-form">
                  <RequiredLegend />
                  <input name="meetingId" type="hidden" value={id} />
                  <BackField back={back} />
                  <input
                    name="fingerprint"
                    type="hidden"
                    value={c.fingerprint}
                  />
                  <label className="field">
                    <RequiredLabel>Motivo de excepción</RequiredLabel>
                    <textarea
                      name="reason"
                      minLength={10}
                      maxLength={2000}
                      required
                    />
                  </label>
                  <SubmitButton>Registrar excepción</SubmitButton>
                </ActionForm>
              </details>
            ) : (
              <p className="notice">
                Requiere revisión por un responsable con acceso a ambas
                asignaciones.
              </p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
  if (folded)
    return (
      <FoldPanel
        title="Choques de horario"
        row={row}
        tone={toReview ? "warn" : "ok"}
        state={
          toReview
            ? `${toReview} por revisar`
            : overlaps.length
              ? `${overlaps.length} con excepción`
              : "ninguno"
        }
      >
        {body}
      </FoldPanel>
    );
  return (
    <section className="panel">
      <h2>Choques de horario</h2>
      {body}
    </section>
  );
}
