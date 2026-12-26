import { z } from "zod";
import { areaPrepSchema, areaProgress } from "@/lib/area-prep";
import type { ApprovedAccess } from "@/lib/staffing/board";

const readyStates = ["ready", "building", "none"] as const;
export type ReadyState = (typeof readyStates)[number];

export type ReadyNumbers = {
  state: ReadyState;
  confirmed: number;
  required: number;
};

/**
 * Plan 6.1 (DECISIONS 25/11/2026, «Equipo listo»): «Listo», «Armando · n de m», «Falta el “Listo”» (ya
 * confirmaron todos) o «Sin empezar». El estado lo deriva la base: hay marca del Responsable y nadie
 * se bajó después; si alguien se baja o se reabre una tarea necesaria, vuelve solo a «Armando».
 */
export function readyLabel({ state, confirmed, required }: ReadyNumbers) {
  if (state === "ready") return "Listo";
  if (state === "none") return "Sin empezar";
  if (required > 0 && confirmed >= required) return "Falta el “Listo”";
  return required > 0 ? `Armando · ${confirmed} de ${required}` : "Armando";
}

/** Color e ícono del estado: el color nunca va solo (lámina V2). */
export function readyPill(state: ReadyState) {
  if (state === "ready") return { tone: "ok" as const, icon: "check" as const };
  if (state === "building")
    return { tone: "warn" as const, icon: "clock" as const };
  return { tone: "neutral" as const, icon: "task" as const };
}

export const teamReadyBoard = z.array(
  z.object({
    teamId: z.uuid(),
    name: z.string(),
    state: z.enum(readyStates),
    confirmed: z.number(),
    required: z.number(),
  }),
);
export type TeamReadyRow = z.infer<typeof teamReadyBoard>[number];

export const teamReadyMeetings = z.array(
  z.object({
    meetingId: z.uuid(),
    title: z.string(),
    date: z.string(),
    time: z
      .string()
      .nullish()
      .transform((v) => v ?? null),
    state: z.enum(readyStates),
    confirmed: z.number(),
    required: z.number(),
  }),
);
export type TeamReadyMeeting = z.infer<typeof teamReadyMeetings>[number];

/** El estado de cada equipo de la reunión, para arriba del resumen de Puestos. */
export async function loadTeamReady(access: ApprovedAccess, meetingId: string) {
  const { data, error } = await access.client.rpc("team_ready_board", {
    p_meeting: meetingId,
  });
  if (error) return null;
  const parsed = teamReadyBoard.safeParse(data);
  return parsed.success ? parsed.data : null;
}

/**
 * Cuántas tareas necesarias del equipo faltan en la reunión, o por qué no se
 * pudo leer. Con alguna sin hacer no se marca «Equipo listo» (DECISIONS 05/12/2026 y
 * 09/12/2026).
 */
export async function loadMissingTasks(
  access: ApprovedAccess,
  meetingId: string,
  teamId: string,
) {
  const { data, error } = await access.client.rpc("list_area_prep", {
    p_meeting: meetingId,
    p_team: teamId,
  });
  if (error) return { error };
  const parsed = areaPrepSchema.safeParse(data);
  if (!parsed.success) return { error: null };
  const { required, done } = areaProgress(parsed.data.tasks);
  return { missing: required - done };
}

/** Las reuniones por venir de un equipo, con su estado (pantalla del Responsable). */
export async function loadTeamReadyMeetings(
  access: ApprovedAccess,
  teamId: string,
) {
  const { data, error } = await access.client.rpc("team_ready_meetings", {
    p_team: teamId,
  });
  if (error) return null;
  const parsed = teamReadyMeetings.safeParse(data);
  return parsed.success ? parsed.data : null;
}
