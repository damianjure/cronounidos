// QR para sumar a alguien en persona (plan 6.3, DECISIONS 25/11/2026): el
// mismo enlace de un uso dibujado como código. Acá vive lo que la pantalla dice
// del código y cómo se nombra el rol que entrega; quién puede generarlo y con
// qué rol lo decide siempre el servidor (`private.may_make_qr`, migración
// 20261216180000). Las opciones que se muestran son las que él devuelve.
import type { AccessOption } from "./program-invites";

/** El tope corto del QR: la decisión pide «del orden de 10 minutos». */
export const QR_TTL_MINUTES = 10;

/** Lo que se lee junto al código. */
export const QR_NOTE = `Mostralo a la persona que tenés enfrente: escanea el código, crea su cuenta y entra con el rol ya puesto. Vale mientras esta pantalla está abierta y además vence a los ${QR_TTL_MINUTES} minutos; sirve para una sola persona. Al cerrar, el código se anula.`;

/** El mensaje cuando el código quedó listo. */
export const QR_READY_NOTE = `Código listo. Vale hasta ${QR_TTL_MINUTES} minutos y para una sola persona.`;

export type QrLevel = "collaborator" | "responsible";

/** Lo que llega del formulario: solo estos dos niveles existen. */
export function parseQrLevel(value: unknown): QrLevel | null {
  return value === "responsible" || value === "collaborator" ? value : null;
}

/** «Integrante de Sonido», «Coordinador de reunión», «Responsable de Sonido». */
export function qrLevelLabel(
  level: QrLevel,
  team: { name: string; areaKey?: string | null },
): string {
  const program = team.areaKey === "program";
  if (level === "responsible")
    return program ? "Coordinador de reunión" : `Responsable de ${team.name}`;
  return program ? "Integrante de Coordinación" : `Integrante de ${team.name}`;
}

/**
 * Las opciones del selector: las que el servidor habilitó, en su orden. Un solo
 * nivel no necesita selector y la pantalla lo muestra como texto.
 */
export function qrLevelOptions(
  levels: readonly string[],
  team: { name: string; areaKey?: string | null },
): AccessOption[] {
  return levels.flatMap((value) => {
    const level = parseQrLevel(value);
    return level ? [{ value: level, label: qrLevelLabel(level, team) }] : [];
  });
}

/**
 * Lo que dice `/unirse` con el nivel y el equipo que devolvió
 * `peek_member_link`: «como Integrante», «como Responsable de Sonido»,
 * «como Integrante de Coordinación», «como Coordinador de reunión». La frase ya
 * nombra el equipo, así que el nivel base no lo repite; en Coordinación manda el
 * nombre propio del rol. Un enlace viejo, sin nivel, se lee como Integrante.
 */
export function joinRoleLabel(
  level: unknown,
  team: { name: string; areaKey?: string | null },
): string {
  const parsed = parseQrLevel(level) ?? "collaborator";
  if (team.areaKey === "program") return qrLevelLabel(parsed, team);
  return parsed === "responsible"
    ? `Responsable de ${team.name}`
    : "Integrante";
}
