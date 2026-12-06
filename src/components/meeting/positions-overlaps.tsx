import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { dateTimeLabel } from "@/lib/date-label";
import type { PositionsBoard } from "@/lib/staffing/board";
import { justifyConflict } from "@/lib/staffing-actions";
import { FoldPanel } from "./fold-panel";
import { BackField, type Back } from "./personas-back";

/** Double bookings against other meetings, with the exception with a reason. */
export function PositionsOverlaps({
  id,
  board,
  back,
  folded = false,
}: {
  id: string;
  board: PositionsBoard;
  back?: Back;
  /** Personas: a closed row that says how many are left to review. */
  folded?: boolean;
}) {
  const { view, overlaps } = board;
  const toReview = overlaps.filter((c) => !c.justification).length;
  const body = (
    <>
      {!overlaps.length && <p>Sin solapamientos detectados.</p>}
      <details className="page-help">
        <summary>Cómo se detectan</summary>
        {view.closed ? (
          <p>
            Solapamientos de las asignaciones finales. La reunión cerrada ya no
            admite cambios.
          </p>
        ) : (
          <p>
            Se compara el borrador de esta reunión con los planes vigentes de
            otras reuniones. Para resolver: reprogramá desde el cronograma,
            reemplazá la persona o registrá una excepción con motivo.
          </p>
        )}
      </details>
      <ul className="member-list">
        {overlaps.map((c) => (
          <li key={c.fingerprint}>
            <h3>{c.personName}</h3>
            <p>{c.description}</p>
            <p>
              {dateTimeLabel(c.startsAt, "America/Argentina/Buenos_Aires")} —{" "}
              {dateTimeLabel(c.endsAt, "America/Argentina/Buenos_Aires")}
            </p>
            {c.justification ? (
              <p>Excepción registrada: {c.justification}</p>
            ) : c.canExcept && !view.closed ? (
              <details className="fold-form">
                <summary>Registrar excepción con motivo</summary>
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
        title="Solapamientos"
        tone={toReview ? "pending" : "success"}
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
      <h2>Solapamientos</h2>
      {body}
    </section>
  );
}
