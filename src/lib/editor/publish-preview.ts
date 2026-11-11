// V2 · etapa 7: lo que la ventana de publicación dice antes de publicar.
export type PublishPreview = {
  recipients: number;
  positions: {
    unassigned: number;
    pending: number;
    criticalUnassigned: number;
  };
};
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** Destinatarios y pendientes conocidos. Los pendientes no bloquean. */
export function describePublish(p: PublishPreview): string {
  const who =
    p.recipients === 0
      ? "No se avisará a nadie."
      : `Se avisará a ${plural(p.recipients, "persona", "personas")}.`;
  const items = [
    p.positions.criticalUnassigned > 0 &&
      `${plural(p.positions.criticalUnassigned, "puesto crítico", "puestos críticos")} sin asignar`,
    p.positions.unassigned - p.positions.criticalUnassigned > 0 &&
      `${plural(p.positions.unassigned - p.positions.criticalUnassigned, "puesto", "puestos")} sin asignar`,
    p.positions.pending > 0 && `${p.positions.pending} por confirmar`,
  ].filter(Boolean);
  const pending = items.length
    ? ` Pendientes: ${items.join(", ")}. Podés publicar igual.`
    : "";
  return `${who}${pending} Los cambios reemplazan la agenda que ven los lectores.`;
}
