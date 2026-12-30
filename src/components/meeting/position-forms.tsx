import { KeepForm } from "@/components/keep-form";
import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { RequiredMark } from "@/components/ui/required";
import { confirmationLabels as labels } from "@/lib/confirmations/model";
import type { PositionsBoard } from "@/lib/staffing/board";
import type { Post } from "@/lib/staffing/people-places";
import { adjustPosition } from "@/lib/staffing-actions";
import { BackField, type Back } from "./personas-back";

/** Change the priority of a post, or remove one that nobody ever held. */
export function PositionAdjust({
  id,
  view,
  position: p,
  back,
}: {
  id: string;
  view: PositionsBoard["view"];
  position: Post;
  back?: Back;
}) {
  return (
    <KeepForm action={adjustPosition} className="auth-form">
      <input name="meetingId" type="hidden" value={id} />
      <BackField back={back} />
      <input name="positionId" type="hidden" value={p.id} />
      <input name="version" type="hidden" value={view.version} />
      <label className="field">
        Prioridad
        <select name="priority" defaultValue={p.priority}>
          <option value="critical">Crítico</option>
          <option value="required">Requerido</option>
          <option value="optional">Opcional</option>
        </select>
      </label>
      <label>
        <input type="checkbox" name="ack" value="yes" required /> Entiendo que
        cambia esta reunión.
        <RequiredMark />
      </label>
      <SubmitButton name="operation" value="priority">
        Cambiar prioridad
      </SubmitButton>
      {!p.history.length && (
        <SubmitButton name="operation" value="remove" variant="outline">
          Eliminar puesto sin historial
        </SubmitButton>
      )}
    </KeepForm>
  );
}

/** Who held the post before, and who took it. */
export function PositionHistory({ position: p }: { position: Post }) {
  return (
    <ul>
      {p.history.map((h, i) => (
        <li key={i}>
          {h.personName} · {h.leftTeam ? "Dejó el equipo" : labels[h.status]}
          {h.released
            ? " · Se quitó del puesto"
            : h.replaced
              ? " · Reemplazado"
              : ""}
          {h.replaced && h.replacementName && (
            <>
              {" por "}
              {h.replacementPersonId ? (
                <Link href={`/personas/${h.replacementPersonId}`}>
                  {h.replacementName}
                </Link>
              ) : (
                h.replacementName
              )}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
