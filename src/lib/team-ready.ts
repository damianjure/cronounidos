import { z } from "zod";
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
 * se bajó después; si alguien se baja, vuelve solo a «Armando».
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
