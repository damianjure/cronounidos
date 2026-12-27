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
  const channels = "en la app y por correo.";
  // Republicar avisa solo a quien le cambió algo, y ese número se sabe recién
  // después de publicar (`notifiedText`).
  if (!options.firstPublish)
    facts.push(`Se avisará solo a quienes les cambió algo, ${channels}`);
  else if (p.recipients > 0)
    facts.push(
      `Se avisará a ${countLabel(p.recipients, "persona", "personas")} y a los Responsables de equipo, ${channels}`,
    );
  else if (noAccount > 0 || p.positions.unassigned > 0)
    facts.push(`Se avisará solo a los Responsables de equipo, ${channels}`);
  else facts.push("Nadie recibe aviso: todavía no hay personas asignadas.");
  if (noAccount > 0)
    facts.push(
      `${without} y no ${noAccount === 1 ? "recibe" : "reciben"} aviso.`,
    );
  if (p.onPublicAgenda)
    facts.push("Quien tenga el enlace público va a ver el programa.");
  return {
    review,
    facts,
    title: publishTitle(move, options.firstPublish ?? false),
    confirmLabel: publishConfirmLabel(review.length),
  };
}

/** What the database counted after the last publish. */
export const publishNotifiedSchema = z.object({
  people: z.number(),
  mailFrom8: z.boolean(),
});
export type PublishNotified = z.infer<typeof publishNotifiedSchema>;

/** «Se avisó a 14 personas.», right after «Cambios publicados.» */
export function notifiedText({ people, mailFrom8 }: PublishNotified) {
  if (people === 0) return "No hizo falta avisar a nadie.";
  const told = `Se avisó a ${countLabel(people, "persona", "personas")}.`;
  return mailFrom8 ? `${told} Los correos salen desde las 8.` : told;
}

/** The reads before the question never arrived: nothing was published. */
export const connectionRetry = {
  title: "No se pudo publicar",
  description:
    "No hay conexión con el servidor. No se publicó nada y tus cambios siguen acá.",
  confirmLabel: "Reintentar",
  cancelLabel: "Seguir editando",
};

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
