/** ADM-14: one list for the «Acción» select and for the labels of existing grants. */
export const PERMISSION_OPTIONS: ReadonlyArray<readonly [string, string]> = [
  ["read_agenda", "Consultar el programa"],
  ["read_people", "Consultar personas"],
  ["read_content", "Consultar notas y contenidos"],
  ["plan", "Planificar"],
  ["publish", "Publicar programas"],
  ["edit_schedule", "Editar programas y responsables de actividades"],
  ["manage_contacts", "Gestionar contactos privados"],
  ["assign", "Asignar"],
  ["edit_roles", "Editar funciones"],
  ["confirm", "Confirmar"],
  ["operate_live", "Operar en vivo"],
  ["administer", "Administrar"],
];
export function permissionLabel(key: string): string {
  return PERMISSION_OPTIONS.find(([k]) => k === key)?.[1] ?? key;
}
