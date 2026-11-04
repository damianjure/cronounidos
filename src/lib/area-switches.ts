import { z } from "zod";

// S4 · The six per-area switches that govern what a Colabora of the area can do.
// «Solo Responsable» powers (manage the team, approve proposed tasks, name
// Responsables, accounts, contacts) are fixed and are NOT switches.
export const areaSwitchNames = [
  "assign",
  "confirm",
  "read_people",
  "read_content",
  "edit_roles",
  "operate_live",
] as const;
export type AreaSwitchName = (typeof areaSwitchNames)[number];

export const areaSwitchLabels: Record<
  AreaSwitchName,
  { label: string; hint: string }
> = {
  assign: {
    label: "Asignar personas",
    hint: "Sumar personas a las tareas y posiciones.",
  },
  confirm: {
    label: "Confirmar asistencia",
    hint: "Marcar confirmaciones en nombre de otras personas.",
  },
  read_people: {
    label: "Ver personas",
    hint: "Consultar el directorio de personas.",
  },
  read_content: {
    label: "Ver contenido",
    hint: "Leer canciones, anuncios y materiales.",
  },
  edit_roles: {
    label: "Editar funciones",
    hint: "Cambiar las funciones de cada posición.",
  },
  operate_live: {
    label: "Operar en vivo",
    hint: "Conducir la reunión en vivo.",
  },
};

export const areaSwitchRows = z.array(
  z.object({ switch: z.enum(areaSwitchNames), enabled: z.boolean() }),
);
export type AreaSwitchRow = z.infer<typeof areaSwitchRows>[number];
