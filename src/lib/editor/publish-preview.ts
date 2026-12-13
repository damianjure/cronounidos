import { z } from "zod";
import { dateLabel } from "../date-label";
import { countLabel } from "./presentation";
// V2 · etapa 7: lo que la ventana de publicación dice antes de publicar.
// Optional fields: a database that predates E12 does not send them.
export const publishPreviewSchema = z.object({
  recipients: z.number(),
  assignedWithoutAccount: z.number().optional(),
  onPublicAgenda: z.boolean().optional(),
  // Double bookings without a registered exception (get_staffing_conflicts).
  overlaps: z.number().optional(),
  positions: z.object({
    unassigned: z.number(),
    pending: z.number(),
    criticalUnassigned: z.number(),
  }),
});
export type PublishPreview = z.infer<typeof publishPreviewSchema>;

/** Destinatarios y pendientes conocidos. Los pendientes no bloquean. */
export function describePublish(
  p: PublishPreview,
  move?: { from: string; to: string },
): string {
  const who =
    p.recipients === 0
      ? "No se avisará a nadie."
      : `Se avisará a ${countLabel(p.recipients, "persona", "personas")}.`;
  const noAccount = p.assignedWithoutAccount ?? 0;
  const why =
    noAccount > 0
      ? ` ${countLabel(noAccount, "persona asignada no tiene", "personas asignadas no tienen")} cuenta, así que no recibe${noAccount === 1 ? "" : "n"} aviso.`
      : "";
  const where = p.onPublicAgenda
    ? " La reunión va a aparecer en la agenda pública."
    : "";
  const overlaps = p.overlaps
    ? `${countLabel(p.overlaps, "solapamiento", "solapamientos")} por revisar`
    : "";
  if (move) {
    const open = p.positions.unassigned;
    const left = open
      ? ` ${open === 1 ? "Queda" : "Quedan"} ${countLabel(open, "puesto", "puestos")} sin asignar.`
      : "";
    const clash = overlaps ? ` Hay ${overlaps}.` : "";
    return `Pasa del ${dateLabel(move.from)} al ${dateLabel(move.to)}. Quienes confirmaron tienen que confirmar de nuevo. ${who}${why}${where}${left}${clash}`;
  }
  const items = [
    p.positions.criticalUnassigned > 0 &&
      `${countLabel(p.positions.criticalUnassigned, "puesto crítico", "puestos críticos")} sin asignar`,
    p.positions.unassigned - p.positions.criticalUnassigned > 0 &&
      `${countLabel(p.positions.unassigned - p.positions.criticalUnassigned, "puesto", "puestos")} sin asignar`,
    p.positions.pending > 0 && `${p.positions.pending} por confirmar`,
    overlaps,
  ].filter(Boolean);
  const pending = items.length
    ? ` Pendientes: ${items.join(", ")}. Podés publicar igual.`
    : "";
  return `${who}${why}${where}${pending} Los cambios reemplazan la agenda que ven los lectores.`;
}
