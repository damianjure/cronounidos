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

/**
 * Lo que hay que revisar antes de publicar (la lista, lo más grave primero) y lo
 * que va a pasar (una línea por hecho). Los pendientes no bloquean.
 */
export function describePublish(
  p: PublishPreview,
  move?: { from: string; to: string },
): { review: string[]; facts: string[] } {
  const critical = p.positions.criticalUnassigned;
  const other = p.positions.unassigned - critical;
  const review: string[] = [];
  if (p.overlaps)
    review.push(
      `${countLabel(p.overlaps, "solapamiento", "solapamientos")} de horario`,
    );
  if (critical > 0)
    review.push(
      `${countLabel(critical, "puesto crítico", "puestos críticos")} sin asignar`,
    );
  if (other > 0)
    review.push(`${countLabel(other, "puesto", "puestos")} sin asignar`);
  // Con fecha nueva todos vuelven a confirmar: contarlos no dice nada.
  if (!move && p.positions.pending > 0)
    review.push(`${p.positions.pending} por confirmar`);

  const facts: string[] = [];
  if (move)
    facts.push(
      `Pasa del ${dateLabel(move.from)} al ${dateLabel(move.to)}.`,
      "Quienes confirmaron confirman de nuevo.",
    );
  const noAccount = p.assignedWithoutAccount ?? 0;
  const without = countLabel(
    noAccount,
    "asignado no tiene cuenta",
    "asignados no tienen cuenta",
  );
  if (p.recipients === 0)
    facts.push(
      noAccount > 0
        ? `No se avisará a nadie: ${without}.`
        : "No se avisará a nadie.",
    );
  else {
    facts.push(
      `Se avisará a ${countLabel(p.recipients, "persona", "personas")}.`,
    );
    if (noAccount > 0)
      facts.push(
        `${without} y no ${noAccount === 1 ? "recibe" : "reciben"} aviso.`,
      );
  }
  if (p.onPublicAgenda) facts.push("Va a aparecer en la agenda pública.");
  return { review, facts };
}

/**
 * F12A: sin la versión publicada no se puede mostrar qué cambia. En vez de
 * publicar a ciegas, la ventana avisa y ofrece reintentar. `null` = seguir.
 */
export function comparisonRetry<T extends { ok: boolean }>(
  published: T | null,
): {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
} | null {
  if (!published || published.ok) return null;
  return {
    title: "No se pudo cargar la comparación",
    description: "Sin ella no ves qué cambia. Reintentá antes de publicar.",
    confirmLabel: "Reintentar",
    cancelLabel: "Seguir editando",
  };
}
