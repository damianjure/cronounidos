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
  // Names of the meeting's teams that have no position at all (filled in by
  // loadPublishPreview from meeting_teams; absent when it could not be read).
  teamsWithoutPositions: z.array(z.string()).optional(),
  positions: z.object({
    unassigned: z.number(),
    pending: z.number(),
    criticalUnassigned: z.number(),
  }),
});
export type PublishPreview = z.infer<typeof publishPreviewSchema>;

/** «A», «A y B», «A, B y C». */
function listNames(names: string[]) {
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
}

/** Title of the publish dialog: «la reunión» only the first time, with no new date. */
export function publishTitle(
  move: { from: string; to: string } | undefined,
  firstPublish: boolean,
) {
  if (move) return "¿Publicar la fecha nueva?";
  return firstPublish ? "¿Publicar la reunión?" : "¿Publicar los cambios?";
}

/** «3 actividades sin responsable»: one line, shared with the fallback notice. */
export function withoutResponsibleLine(count: number) {
  return `${countLabel(count, "actividad", "actividades")} sin responsable`;
}

/** «Publicar igual» when there is something to review; it never blocks. */
export function publishConfirmLabel(reviewCount: number) {
  return reviewCount > 0 ? "Publicar igual" : "Publicar";
}

/**
 * Lo que hay que revisar antes de publicar (la lista, lo más grave primero) y lo
 * que va a pasar (una línea por hecho). Los pendientes no bloquean.
 * `withoutResponsible` is the editor's own count of activities without somebody
 * in charge (the same one the editor's «Faltan N responsables» shows).
 */
export function describePublish(
  p: PublishPreview,
  move?: { from: string; to: string },
  options: { withoutResponsible?: number; firstPublish?: boolean } = {},
): { review: string[]; facts: string[]; title: string; confirmLabel: string } {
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
  const withoutResponsible = options.withoutResponsible ?? 0;
  if (withoutResponsible > 0)
    review.push(withoutResponsibleLine(withoutResponsible));
  const bare = p.teamsWithoutPositions ?? [];
  if (bare.length > 0) review.push(`${listNames(bare)} sin puestos`);
  if (other > 0)
    review.push(`${countLabel(other, "puesto", "puestos")} sin asignar`);
  // Con fecha nueva todos vuelven a confirmar: contarlos no dice nada.
  if (!move && p.positions.pending > 0)
    review.push(
      `${p.positions.pending} ${p.positions.pending === 1 ? "pendiente" : "pendientes"}`,
    );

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
        : "Nadie recibe aviso: todavía no hay personas asignadas.",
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
  return {
    review,
    facts,
    title: publishTitle(move, options.firstPublish ?? false),
    confirmLabel: publishConfirmLabel(review.length),
  };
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
