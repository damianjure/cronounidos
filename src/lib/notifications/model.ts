import { minutesLabel } from "@/lib/live/model";
import { z } from "zod";
import { dateLabel, titleWithoutDate } from "@/lib/date-label";
import { shortDayLabel } from "@/lib/home-emphasis";
import { fichaPath } from "@/lib/personas-tabs";
export const noticeKind = z.enum([
  "assigned",
  "removed",
  "schedule_changed",
  "meeting_cancelled",
  "reminder_pending",
  "planner_unavailable_response",
  "planner_unavailability_conflict",
  "planner_swap_request",
  "planner_unsure_pending",
  "swap_rejected",
  "swap_approved",
  "live_message",
  "task_assigned",
  "task_removed",
  "task_reset",
  "task_cancelled",
  "task_reactivated",
  "task_reminder",
  "task_overdue",
  "primary_function_changed",
  "live_replacement_needed",
  "rehearsal_team_withdrawn",
  "live_replacement_proposed",
  "live_replacement_accepted",
  "task_needs_responsible",
  "task_responsible_offer",
  "task_responsible_declined",
  "repertoire_shared",
  "area_reset",
  "material_new",
  "request_received",
  "request_answered",
  "review_pending",
  "review_returned",
  "review_published",
  "note_received",
  "note_reply",
  "meeting_closed",
  "live_interrupted",
  "live_resumed",
  "invitation_accepted",
  "invitation_rejected",
  "invitation_cancelled",
  "invitation_activated",
  "invitation_superseded",
  "access_reduced",
  "responsible_proposed",
  "responsible_accepted",
  "responsible_declined",
  "team_manager_changed",
  "faculties_summary",
  "program_teams_managed",
  "member_removed",
  "replacement_needed",
  "suspension_review",
  "team_lead_suspended",
  "account_review_requested",
  "team_person_requested",
  "team_person_accepted",
  "team_person_rejected",
  "team_person_expired",
  "team_person_void",
  "feedback_mention",
  "meeting_observation",
  "lyrics_updated",
  "lyrics_review_pending",
  // Plan 6.1: el Responsable marcó su equipo listo para la reunión.
  "team_ready",
  // Alabanza (S6): Música dio el OK de la alabanza; lo recibe Multimedia.
  "alabanza_habilitada",
  // Alabanza: 48 h antes de la reunión, Música recibe cuántas letras faltan.
  "lyrics_missing_reminder",
  // «¿Podés el …?»: only the date, the meeting may still be a draft.
  "availability_asked",
  // Quien preguntó «¿Podés el…?»: cuántas personas respondieron, un solo aviso.
  "availability_answered",
  // Publicar: un aviso por equipo al Responsable, con quiénes quedaron y qué falta.
  "team_published",
  // Dos días antes: quiénes de su equipo siguen sin responder, al Responsable.
  "team_pending",
  // Se canceló la reunión: el Responsable del equipo ya no tiene que prepararlo.
  "team_cancelled",
  // Una persona dejó un equipo: un solo aviso con todos los puestos que dejó.
  "team_left_posts",
  // Quien pidió algo recibe la respuesta (29/12/2026).
  "rehearsal_accepted",
  "rehearsal_declined",
  "join_request_accepted",
  "join_request_declined",
  "live_replacement_declined",
  "task_responsible_accepted",
  "task_responsible_withdrawn",
  "task_proposal_accepted",
  "task_proposal_declined",
]);
export type NoticeKind = z.infer<typeof noticeKind>;
// One post somebody left when they went out of a team.
const leftPost = z.object({
  assignmentId: z.uuid(),
  meetingId: z.uuid(),
  title: z.string(),
  date: z.string(),
  time: z.string().optional(),
  role: z.string().optional(),
});
export type LeftPost = z.infer<typeof leftPost>;
// Payload frozen by the database when the notice was created.
const noticePayload = z.object({
  // A question about a date carries no title.
  title: z.string().default(""),
  date: z.string(),
  time: z.string().optional(),
  team: z.string().optional(),
  // The invited team said no to the new day of a rehearsal.
  declined: z.boolean().optional(),
  // That same notice, for the team that invited: it can invite another one.
  reinvite: z.boolean().optional(),
  // The answer to the person's own request to join; `person` is who answered.
  mine: z.boolean().optional(),
  role: z.string().optional(),
  activity: z.string().optional(),
  previousDate: z.string().optional(),
  previousTime: z.string().optional(),
  // Change summary (V2-3): where the activity sits, how long it is, its songs.
  blockOrder: z.number().optional(),
  previousBlockOrder: z.number().optional(),
  durationMin: z.number().optional(),
  previousDurationMin: z.number().optional(),
  songs: z.array(z.string()).optional(),
  song: z.string().optional(),
  previousSongs: z.array(z.string()).optional(),
  person: z.string().optional(),
  // Duplicate offer closed (F1-18): how the person answered the other one.
  outcome: z.string().optional(),
  // Grouped reminders: how many tasks the notice covers.
  count: z.number().optional(),
  // The manager's note on the assignment (assigned and reminder notices).
  note: z.string().optional(),
  // «Aún no lo sé» reminders: `reminder: "unsure"`, the stage (7 or 2 days) and
  // how many days were left when it was created.
  reminder: z.string().optional(),
  stage: z.number().optional(),
  daysLeft: z.number().optional(),
  // Why someone declined; only on planner_unavailable_response notices.
  reason: z.string().optional(),
  // The post is open because the person was taken out of the team.
  leftTeam: z.boolean().optional(),
  proposedPerson: z.string().optional(),
  // Live messages: the text and who it was addressed to.
  message: z.string().optional(),
  // Requests: which one, to open it from the notice of its answer.
  requestId: z.uuid().optional(),
  audience: z.string().optional(),
  // Repertoire shared: what changed since the previous shared copy (A15).
  reshared: z.boolean().optional(),
  added: z.array(z.string()).optional(),
  removed: z.array(z.string()).optional(),
  changed: z.array(z.string()).optional(),
  playlistChanged: z.boolean().optional(),
  // «Alabanza habilitada»: cuántas canciones hay y cuántas no tienen letra.
  songsCount: z.number().optional(),
  lyricsMissing: z.number().optional(),
  // «Se publicó una reunión con tu equipo»: first names (at most 8) and role
  // names (at most 5), the real totals, and, on a republish, whether the team
  // itself changed (people or places) besides the date or the time.
  people: z.array(z.string()).optional(),
  peopleTotal: z.number().optional(),
  open: z.array(z.string()).optional(),
  openTotal: z.number().optional(),
  teamId: z.string().optional(),
  update: z.boolean().optional(),
  teamChanged: z.boolean().optional(),
  // «Faltan responder» (`people` are those who have not answered) and
  // «Se canceló» (`teams`, the names of the person's teams): who the notice
  // reaches in place of a team without Responsable, and the teams it is about.
  standIn: z.boolean().optional(),
  teams: z.array(z.string()).optional(),
  // «Respondieron 3 de 5»: people who answered, people asked, the days of the
  // consultation (`date` is the first) and how many answers are still missing.
  answered: z.number().optional(),
  asked: z.number().optional(),
  days: z.number().optional(),
  missing: z.number().optional(),
  // The account that asked to be reviewed; an odd value never hides the notice.
  requested_by: z.uuid().optional().catch(undefined),
  // Admin already answered that request.
  resolved: z.boolean().optional().catch(undefined),
  // «Dejó el equipo»: the posts this person may read now. Not in the row, which
  // only has `count`: list_left_posts gives them (withLeftPosts).
  posts: z.array(leftPost).optional().catch(undefined),
});
export const assignmentNotice = z.object({
  id: z.uuid(),
  kind: noticeKind,
  assignment_id: z.uuid().nullable(),
  // Null for a note not linked to a meeting.
  meeting_id: z.uuid().nullable(),
  payload_json: noticePayload,
  created_at: z.string(),
  read_at: z.string().nullable(),
});
export const assignmentNoticeList = z.array(assignmentNotice);
// Row by row: a notice kind that Postgres knows before this build does (a
// deploy order accident) must not hide the rest of the inbox.
export function parseNoticeList(data: unknown): AssignmentNotice[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const parsed = assignmentNotice.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}
export type AssignmentNotice = z.infer<typeof assignmentNotice>;
const when = (date: string, time?: string) =>
  [dateLabel(date), time].filter(Boolean).join(" · ");
/** The meeting went to another day, so earlier confirmations fell. */
function isMoved(p: AssignmentNotice["payload_json"]) {
  return !!p.previousDate && p.previousDate !== p.date;
}
const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
// «Bajo», «Bajo y Guitarra ×2», «A, B, C, D, E y 2 más».
function openRoles(names: string[], total: number) {
  const seen = new Map<string, number>();
  for (const n of names) seen.set(n, (seen.get(n) ?? 0) + 1);
  const items = [...seen].map(([n, c]) => (c > 1 ? `${n} ×${c}` : n));
  const more = Math.max(total - names.length, 0);
  if (more) return `${items.join(", ")} y ${more} más`;
  return items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
}
function dayTime(date: string, time?: string) {
  const day = shortDayLabel(date);
  return [day.charAt(0).toLowerCase() + day.slice(1), time]
    .filter(Boolean)
    .join(" · ");
}
function teamPublished(p: AssignmentNotice["payload_json"]) {
  const title = titleWithoutDate(p.title, p.date);
  const people = p.peopleTotal ?? p.people?.length ?? 0;
  const open = Math.max(p.openTotal ?? 0, p.open?.length ?? 0);
  const summary =
    people || open
      ? [
          people ? count(people, "persona", "personas") : "sin personas",
          open
            ? `${count(open, "puesto sin cubrir", "puestos sin cubrir")}: ${openRoles(p.open ?? [], open)}`
            : "equipo completo",
        ]
      : ["sin personas ni puestos"];
  const now = dayTime(p.date, p.time);
  if (!p.update)
    return {
      title: `Se publicó ${title}`,
      detail: [now, p.team, ...summary].filter(Boolean).join(" · "),
    };
  const dayChanged = !!p.previousDate && p.previousDate !== p.date;
  const heading = p.teamChanged
    ? `Cambió tu equipo en ${title}`
    : `Cambió ${dayChanged ? "el día" : "el horario"} de ${title}`;
  const before = dayTime(p.previousDate ?? p.date, p.previousTime ?? p.time);
  return {
    title: heading,
    detail: [
      before !== now ? `Ahora ${now} (antes ${before})` : now,
      p.team,
      ...summary,
    ]
      .filter(Boolean)
      .join(" · "),
  };
}
// «Ana, Luis y Marta», «Ana, Luis y 3 más» when the list was cut short.
function peopleList(names: string[], total: number) {
  const more = Math.max(total - names.length, 0);
  if (more) return `${names.join(", ")} y ${more} más`;
  return names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
}
function teamPending(p: AssignmentNotice["payload_json"]) {
  const names = p.people ?? [];
  const total = Math.max(p.peopleTotal ?? 0, names.length);
  return {
    title: `${total === 1 ? "Falta" : "Faltan"} responder ${count(total, "persona", "personas")} de ${p.team ?? "tu equipo"}`,
    detail: [
      titleWithoutDate(p.title, p.date),
      dayTime(p.date, p.time),
      peopleList(names, total),
    ]
      .filter(Boolean)
      .join(" · "),
  };
}
function teamCancelled(p: AssignmentNotice["payload_json"]) {
  const teams = p.teams ?? [];
  return {
    title: `Se canceló ${titleWithoutDate(p.title, p.date)}`,
    detail: [
      dayTime(p.date, p.time),
      teams.length
        ? `${peopleList(teams, teams.length)} ${teams.length === 1 ? "ya no tiene" : "ya no tienen"} que prepararse`
        : "Ya no hay nada que preparar",
    ]
      .filter(Boolean)
      .join(" · "),
  };
}
/** What list_left_posts answers: the readable posts of each notice. */
export const leftPostsRead = z.array(
  z.object({ noticeId: z.uuid(), posts: z.array(leftPost) }),
);
/** Puts on each «dejó el equipo» the posts its reader may see today. */
export function withLeftPosts(
  notices: AssignmentNotice[],
  read: z.infer<typeof leftPostsRead>,
): AssignmentNotice[] {
  const posts = new Map(read.map((r) => [r.noticeId, r.posts]));
  return notices.map((n) =>
    n.kind === "team_left_posts"
      ? {
          ...n,
          payload_json: { ...n.payload_json, posts: posts.get(n.id) ?? [] },
        }
      : n,
  );
}
/** Every post they left, also the ones this reader may not see. */
export const leftPostCount = (p: AssignmentNotice["payload_json"]) =>
  Math.max(p.count ?? 0, p.posts?.length ?? 0);
/** «Guitarra» over «Culto · dom 4/1 · 10:00»; with no function, the meeting. */
export function leftPostText(post: LeftPost) {
  const title = titleWithoutDate(post.title, post.date);
  const when = dayTime(post.date, post.time);
  return post.role
    ? { title: post.role, detail: `${title} · ${when}` }
    : { title, detail: when };
}
export const leftPostLink = (post: LeftPost) =>
  `/cronograma/${post.meetingId}/personas?asignar=${post.assignmentId}`;
function teamLeft(p: AssignmentNotice["payload_json"]) {
  const n = leftPostCount(p);
  const only = p.posts?.[0];
  return {
    title: `${p.person ?? "Una persona"} dejó el equipo${p.team ? ` ${p.team}` : ""}`,
    detail:
      n > 1
        ? `Quedaron ${n} puestos sin cubrir`
        : only
          ? `Quedó sin cubrir: ${leftPostText(only).title} · ${leftPostText(only).detail}`
          : n
            ? "Quedó 1 puesto sin cubrir"
            : "",
  };
}
const INVITE_ANOTHER = "Podés invitar a otro equipo";
export function noticeText({ kind, payload_json: p }: AssignmentNotice) {
  const what = p.role ? `como ${p.role}` : `en ${p.activity ?? "una reunión"}`;
  const list = (label: string, items?: string[]) =>
    items?.length ? `${label}: ${items.join(", ")}` : null;
  const title = titleWithoutDate(p.title, p.date);
  // With a role the title does not name the activity, so a person who serves
  // in several activities got identical notices (recorrido 19/12/2026).
  const activity = p.role && p.activity ? `Actividad: ${p.activity}` : null;
  const meeting = [activity, title, when(p.date, p.time), p.team]
    .filter(Boolean)
    .join(" · ");
  const answered = [title, dayTime(p.date, p.time)].filter(Boolean).join(" · ");
  switch (kind) {
    case "team_published":
      return teamPublished(p);
    case "team_pending":
      return teamPending(p);
    case "team_cancelled":
      return teamCancelled(p);
    case "team_left_posts":
      return teamLeft(p);
    case "availability_asked": {
      const day = shortDayLabel(p.date);
      return {
        title: `¿Podés el ${day.charAt(0).toLowerCase() + day.slice(1)}?`,
        detail: p.activity ? `Es por: ${p.activity}.` : "Respondé si podés.",
      };
    }
    case "availability_answered": {
      const days = p.days ?? 1;
      const missing = p.missing ?? 0;
      return {
        title: `${p.answered === 1 ? "Respondió" : "Respondieron"} ${p.answered ?? 0} de ${p.asked ?? 0}`,
        detail: [
          p.team,
          days > 1
            ? `${days} días, desde el ${dayTime(p.date)}`
            : dayTime(p.date),
          // With one day it is the difference the title already tells.
          days > 1 &&
            missing > 0 &&
            `${missing === 1 ? "Falta" : "Faltan"} ${count(missing, "respuesta", "respuestas")}, contando cada día`,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    }
    case "assigned":
      return {
        title: `Te asignaron ${what}`,
        detail: [meeting, p.note && `Nota del encargado: ${p.note}`]
          .filter(Boolean)
          .join(" · "),
      };
    case "removed":
      return {
        title: p.role
          ? `Ya no tenés la asignación de ${p.role}`
          : `Ya no tenés una asignación en ${p.title}`,
        detail: meeting,
      };
    case "meeting_cancelled":
      return { title: `Se canceló ${p.title}`, detail: meeting };
    // Area preparation (A22, A24): `activity` carries the task title.
    case "task_assigned":
      return {
        title: `Te asignaron la tarea «${p.activity ?? "sin título"}»`,
        detail: meeting,
      };
    case "task_removed":
      return {
        title: `Ya no tenés la tarea «${p.activity ?? "sin título"}»`,
        detail: meeting,
      };
    case "task_reset":
      return {
        title: `Se cambió la tarea «${p.activity ?? "sin título"}»: volvió a pendiente`,
        detail: meeting,
      };
    case "task_cancelled":
      return {
        title: `Se canceló la tarea «${p.activity ?? "sin título"}»`,
        detail: [meeting, p.reason && `Motivo: ${p.reason}`]
          .filter(Boolean)
          .join(" · "),
      };
    case "task_reactivated":
      return {
        title: `Se reactivó la tarea «${p.activity ?? "sin título"}»`,
        detail: meeting,
      };
    case "rehearsal_team_withdrawn":
      return {
        title: p.declined
          ? `${p.team ?? "Un equipo"} no va al ensayo`
          : `${p.team ?? "Tu equipo"} fue retirado del ensayo`,
        detail: p.reinvite ? `${answered} · ${INVITE_ANOTHER}` : meeting,
      };
    case "rehearsal_declined":
      return {
        title: `${p.team ?? "Un equipo"} no va al ensayo`,
        detail: `${answered} · ${INVITE_ANOTHER}`,
      };
    case "rehearsal_accepted":
      return {
        title: `${p.team ?? "Un equipo"} va al ensayo`,
        detail: answered,
      };
    case "join_request_declined":
      if (p.mine)
        return {
          title: `${p.team ?? "El equipo"} no te suma por ahora`,
          detail: `${p.person ? `Respondió ${p.person}. ` : ""}Podés volver a pedirlo.`,
        };
      return {
        title: `${p.team ?? "El equipo"} no suma a ${p.person ?? "la persona"}`,
        detail: "Podés pedir a otra persona o a otro equipo",
      };
    case "join_request_accepted":
      if (p.mine)
        return {
          title: `Ya sos parte de ${p.team ?? "ese equipo"}`,
          detail: p.person ? `Respondió ${p.person}` : "",
        };
      return {
        title: `${p.team ?? "El equipo"} suma a ${p.person ?? "la persona"}`,
        detail: "Falta que la persona acepte",
      };
    case "live_replacement_declined":
      return {
        title: `${p.person ?? "Alguien"} no puede hacer el reemplazo en ${p.role ?? "un puesto"}`,
        detail: `${answered} · Podés proponer a otra persona`,
      };
    case "task_responsible_accepted":
      return {
        title: `${p.person ?? "Alguien"} tomó «${p.activity ?? "sin título"}»`,
        detail: answered,
      };
    case "task_responsible_withdrawn":
      return {
        title: `Ya no hace falta que te encargues de «${p.activity ?? "sin título"}»`,
        detail: answered,
      };
    case "task_proposal_accepted":
      return {
        title: `${p.team ?? "El equipo"} aceptó la tarea «${p.activity ?? "sin título"}»`,
        detail: answered,
      };
    case "task_proposal_declined":
      return {
        title: `${p.team ?? "El equipo"} no aceptó la tarea «${p.activity ?? "sin título"}»`,
        detail: answered,
      };
    case "live_replacement_needed":
      return {
        title: `${p.person ?? "Alguien"} necesita reemplazo en ${p.role ?? "un puesto"}`,
        detail: [meeting, p.team, p.reason && `Motivo: ${p.reason}`]
          .filter(Boolean)
          .join(" · "),
      };
    case "live_replacement_proposed":
      return {
        title: `Te proponen reemplazar a ${p.person ?? "otra persona"} en ${p.role ?? "un puesto"}`,
        detail: [meeting, p.team].filter(Boolean).join(" · "),
      };
    case "live_replacement_accepted":
      return {
        title: `${p.person ?? "Alguien"} aceptó el reemplazo en ${p.role ?? "un puesto"}`,
        detail: [meeting, p.team].filter(Boolean).join(" · "),
      };
    case "primary_function_changed":
      return {
        title: p.role
          ? `${p.person ?? "Alguien"}: función principal ${p.role}`
          : `${p.person ?? "Alguien"}: sin función principal`,
        detail: [p.team, p.message].filter(Boolean).join(" · "),
      };
    case "task_reminder":
      return {
        title:
          (p.count ?? 1) > 1
            ? `Mañana vencen ${p.count} tareas`
            : "Mañana vence una tarea",
        detail: [p.activity, meeting].filter(Boolean).join(" · "),
      };
    case "task_overdue":
      return {
        title:
          (p.count ?? 1) > 1
            ? `Se vencieron ${p.count} tareas`
            : "Se venció una tarea",
        detail: [p.activity, meeting].filter(Boolean).join(" · "),
      };
    case "task_needs_responsible":
      return {
        title: `La tarea «${p.activity ?? "sin título"}» necesita responsable`,
        detail: [
          p.person && `${p.person} indicó que no puede hacerla`,
          p.reason && `Motivo: ${p.reason}`,
          meeting,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "task_responsible_offer":
      return {
        title: `Te propusieron encargarte de la tarea «${p.activity ?? "sin título"}»`,
        detail: meeting,
      };
    case "task_responsible_declined":
      return {
        title: `${p.person ?? "Una persona"} no aceptó encargarse de «${p.activity ?? "sin título"}»`,
        detail: meeting,
      };
    case "reminder_pending":
      // «Aún no lo sé» reminders say so; the usual one asks to confirm.
      return p.reminder === "unsure"
        ? {
            title: `Recordatorio: todavía no confirmaste tu asignación ${what}`,
            detail: [
              p.daysLeft !== undefined &&
                `Respondiste «Aún no lo sé»; ${
                  p.daysLeft === 0
                    ? "es hoy"
                    : p.daysLeft === 1
                      ? "falta 1 día"
                      : `faltan ${p.daysLeft} días`
                }`,
              meeting,
              p.note && `Nota del encargado: ${p.note}`,
            ]
              .filter(Boolean)
              .join(" · "),
          }
        : {
            title: `Recordatorio: confirmá tu asignación ${what}`,
            detail: meeting,
          };
    case "planner_unavailable_response":
      return {
        title: `${p.person ?? "Una persona"} ${p.leftTeam ? "dejó el equipo" : "respondió que no puede"}`,
        detail: [
          p.role ?? p.activity,
          meeting,
          !p.leftTeam && p.reason && `Motivo: ${p.reason}`,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "planner_unavailability_conflict":
      return {
        title: `${p.person ?? "Una persona"} marcó que no está disponible ese día`,
        detail: [p.role ?? p.activity, meeting].filter(Boolean).join(" · "),
      };
    case "planner_swap_request":
      return {
        title: `${p.person ?? "Una persona"} pidió un cambio con ${p.proposedPerson ?? "otra persona"}`,
        detail: [p.role ?? p.activity, meeting].filter(Boolean).join(" · "),
      };
    case "planner_unsure_pending":
      return {
        title: `${p.person ?? "Una persona"} sigue sin saber si puede`,
        detail: [
          p.daysLeft !== undefined &&
            `Respondió «Aún no lo sé»; ${
              p.daysLeft === 0
                ? "es hoy"
                : p.daysLeft === 1
                  ? "falta 1 día"
                  : `faltan ${p.daysLeft} días`
            }`,
          p.role ?? p.activity,
          meeting,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "swap_approved":
      return {
        title: "Coordinación aprobó tu pedido de cambio",
        detail: [
          // Who goes now first: the row cuts what does not fit.
          p.proposedPerson && `Va ${p.proposedPerson}`,
          p.role ?? p.activity,
          meeting,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "swap_rejected":
      return {
        title: "Coordinación rechazó tu pedido de cambio",
        detail: [p.role ?? p.activity, meeting].filter(Boolean).join(" · "),
      };
    case "live_message":
      return {
        title: p.message ?? "Mensaje en vivo",
        detail: [`Mensaje en vivo para ${p.audience ?? "tu equipo"}`, p.title]
          .filter(Boolean)
          .join(" · "),
      };
    case "repertoire_shared": {
      return {
        title: p.reshared
          ? "Música actualizó el setlist compartido"
          : "Música compartió el setlist",
        detail: [
          list("Agregadas", p.added),
          list("Quitadas", p.removed),
          list("Cambiadas", p.changed),
          meeting,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    }
    // Recordatorio a Música: faltan letras y la reunión es en 48 h o menos.
    // Solo conteos, igual que «alabanza habilitada».
    case "lyrics_missing_reminder": {
      const missing = p.lyricsMissing ?? 0;
      return {
        title: "Faltan letras para la reunión",
        detail: [
          meeting,
          `${missing} ${missing === 1 ? "canción sin letra" : "canciones sin letra"}`,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    }
    // Alabanza (S6): Música habilitó la alabanza; Multimedia la recibe primero.
    // Solo conteos: la letra y los acordes nunca viajan en el aviso.
    case "alabanza_habilitada": {
      const songs = p.songsCount ?? 0;
      const missing = p.lyricsMissing ?? 0;
      return {
        title: "Música habilitó la alabanza",
        detail: [
          meeting,
          `${songs} ${songs === 1 ? "canción" : "canciones"}`,
          missing > 0 ? `${missing} sin letra` : "todas con letra",
        ]
          .filter(Boolean)
          .join(" · "),
      };
    }
    case "area_reset":
      return {
        title: `${p.team ?? "Tu equipo"} volvió a Pendiente por un cambio de setlist`,
        detail: [
          list("Agregadas", p.added),
          list("Quitadas", p.removed),
          list("Cambiadas", p.changed),
          p.playlistChanged ? "Cambió la playlist" : null,
          meeting,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "material_new":
      return {
        title: p.reshared
          ? `Cambió el material de ${p.activity ?? "una actividad"}`
          : `Material nuevo en ${p.activity ?? "una actividad"}`,
        detail: meeting,
      };
    case "request_received":
      return {
        title: `${p.person ?? "Alguien"} te hizo un pedido`,
        detail: [p.message, meeting].filter(Boolean).join(" · "),
      };
    case "meeting_closed":
      return {
        title: `Terminó ${p.title}`,
        detail: [
          p.person ? `Cerró ${p.person}` : null,
          p.activity
            ? `«${p.activity}» terminó por el cierre de la reunión`
            : null,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "live_interrupted":
      return {
        title: `Se interrumpió ${p.title}`,
        detail: p.person ? `Lo confirmó ${p.person}` : "",
      };
    case "live_resumed":
      return {
        title: `Se reanudó ${p.title}`,
        detail: p.person ? `Lo reanudó ${p.person}` : "",
      };
    case "note_received":
      return {
        title: `${p.person ?? "Alguien"} te dejó una nota`,
        detail: "Abrila en Notas entre equipos.",
      };
    case "note_reply":
      return {
        title: `${p.person ?? "Alguien"} respondió una nota`,
        detail: "Abrila en Notas entre equipos.",
      };
    // Invitation offers (E16): no meeting; the payload names the person and team.
    case "invitation_accepted":
      return {
        title: `${p.person ?? "Alguien"} aceptó la invitación a ${p.team ?? "un equipo"}`,
        detail: "El acceso ya está activo.",
      };
    case "invitation_rejected":
      return {
        title: `${p.person ?? "Alguien"} no aceptó la invitación a ${p.team ?? "un equipo"}`,
        detail: "Conserva los accesos que ya tenía.",
      };
    // F1-18: the person answered another, identical offer; yours was closed.
    case "invitation_superseded":
      return {
        title: `Se cerró tu invitación repetida a ${p.team ?? "un equipo"}`,
        detail:
          p.outcome === "rejected"
            ? `${p.person ?? "La persona"} no aceptó otra igual.`
            : `${p.person ?? "La persona"} ya respondió otra igual.`,
      };
    case "invitation_cancelled":
      return {
        title: `Se canceló tu invitación a ${p.team ?? "un equipo"}`,
        detail: "No hace falta que respondas.",
      };
    // E17 T3: the database writes the whole sentence into the payload title.
    case "responsible_proposed":
    case "responsible_accepted":
    case "responsible_declined":
    case "team_manager_changed":
    case "faculties_summary":
    case "program_teams_managed":
    case "member_removed":
    case "replacement_needed":
    case "suspension_review":
    case "team_lead_suspended":
    case "account_review_requested":
    case "team_person_requested":
    case "team_person_accepted":
    case "team_person_rejected":
    case "team_person_expired":
    case "team_person_void":
      return { title: p.title, detail: p.message ?? "" };
    case "access_reduced":
      return {
        title: `Cambió tu acceso a ${p.team ?? "un equipo"}`,
        detail:
          "Se aplicó de inmediato; consultá a quien administra si tenés dudas.",
      };
    case "invitation_activated":
      return {
        title: `${p.person ?? "Alguien"} completó su cuenta`,
        detail: p.team
          ? `Todavía no aceptó ${p.team}.`
          : "Todavía no aceptó ningún equipo.",
      };
    case "request_answered":
      return {
        title: `${p.person ?? "Alguien"} respondió tu pedido`,
        detail: [p.message, meeting].filter(Boolean).join(" · "),
      };
    // Draft review (slice 12/13): title and date only; the reason is the one
    // the publisher wrote for the sender.
    case "review_pending":
      return {
        title: "Hay un borrador esperando tu aprobación",
        detail: meeting,
      };
    case "review_returned":
      return {
        title: "Te devolvieron el borrador",
        detail: [meeting, p.reason && `Motivo: ${p.reason}`]
          .filter(Boolean)
          .join(" · "),
      };
    case "review_published":
      return { title: "Se publicó tu borrador", detail: meeting };
    // E20 / observations / lyrics: the payload carries title, date and (lyrics) the song.
    case "feedback_mention":
      return {
        title: "Te mencionaron en un pedido de feedback",
        detail: meeting,
      };
    case "team_ready":
      return {
        title: `${p.team ?? "Un equipo"} está listo`,
        detail: [title, when(p.date, p.time)].filter(Boolean).join(" · "),
      };
    case "meeting_observation":
      return {
        title: "Hay observaciones nuevas sobre una reunión",
        detail: meeting,
      };
    case "lyrics_updated":
      return {
        title: `Cambió la letra de ${p.song ?? "una canción"}`,
        detail: meeting,
      };
    case "lyrics_review_pending":
      return { title: "Hay letras para revisar", detail: meeting };
    case "schedule_changed": {
      // Only a real difference: a notice that carries the previous values (for a
      // duration change, say) must not read «Ahora X (antes X)».
      const timeChanged =
        (!!p.previousDate && p.previousDate !== p.date) ||
        (!!p.previousTime && p.previousTime !== p.time);
      const before = when(p.previousDate ?? p.date, p.previousTime ?? p.time);
      const changes = [
        p.previousBlockOrder !== undefined &&
          p.blockOrder !== undefined &&
          `Orden: pasa del puesto ${p.previousBlockOrder} al ${p.blockOrder}`,
        p.previousDurationMin !== undefined &&
          p.durationMin !== undefined &&
          `Duración: de ${
            p.previousDurationMin < 60 && p.durationMin < 60
              ? p.previousDurationMin
              : minutesLabel(p.previousDurationMin * 60)
          } a ${minutesLabel(p.durationMin * 60)}`,
        p.previousSongs !== undefined &&
          `Canciones: ahora ${p.songs?.length ? p.songs.join(", ") : "sin canciones"} (antes ${p.previousSongs.length ? p.previousSongs.join(", ") : "sin canciones"})`,
      ].filter(Boolean);
      return {
        title: timeChanged
          ? `Cambió ${isMoved(p) ? "la fecha" : "el horario"} de ${p.title}`
          : `Cambió tu actividad ${p.activity ?? p.title}`,
        detail: [
          timeChanged && `Ahora ${when(p.date, p.time)} (antes ${before})`,
          ...changes,
          timeChanged ? (p.role ?? p.activity) : p.title,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    }
  }
}
// Where a repertoire, material or request notice leads; other kinds have
// their own links in Avisos.
export function noticeLink(
  kind: NoticeKind,
  meetingId: string | null,
  assignmentId: string | null = null,
  payload: {
    requested_by?: string;
    requestId?: string;
    teamId?: string;
    posts?: LeftPost[];
    count?: number;
    reinvite?: boolean;
    mine?: boolean;
  } = {},
) {
  if (kind === "note_received" || kind === "note_reply")
    return { href: "/bandeja?tab=leer", label: "Ver notas" };
  if (kind === "availability_answered")
    return {
      href: `/mi-area/equipo?tab=disponibilidad&equipo=${payload.teamId ?? ""}`,
      label: "Ver quién puede",
    };
  if (kind === "join_request_accepted" || kind === "join_request_declined") {
    if (payload.mine)
      return { href: "/cuenta?abrir=equipos", label: "Ver tus equipos" };
    return {
      href: payload.teamId
        ? `/mi-area/equipo?area=${encodeURIComponent(payload.teamId)}&tab=personas`
        : "/mi-area/equipo",
      label: "Ver el equipo",
    };
  }
  if (kind === "team_person_requested")
    return {
      href: payload.teamId
        ? `/mi-area/equipo?area=${encodeURIComponent(payload.teamId)}&tab=personas`
        : "/mi-area/equipo",
      label: "Ver el pedido",
    };
  if (
    kind === "team_person_accepted" ||
    kind === "team_person_rejected" ||
    kind === "team_person_expired" ||
    kind === "team_person_void"
  )
    return { href: "/personas?view=personas", label: "Ver pedidos" };
  if (kind === "account_review_requested" && payload.requested_by)
    return {
      href: fichaPath(null, payload.requested_by),
      label: "Ver la cuenta",
    };
  // Several posts: the row gives each its own link.
  if (kind === "team_left_posts")
    return payload.posts?.length === 1 && (payload.count ?? 1) === 1
      ? { href: leftPostLink(payload.posts[0]), label: "Reemplazar" }
      : null;
  if (!meetingId) return null;
  switch (kind) {
    case "lyrics_missing_reminder":
      return { href: `/repertorio/${meetingId}`, label: "Cargar letras" };
    case "repertoire_shared":
    case "alabanza_habilitada":
    case "area_reset":
      return { href: `/repertorio/${meetingId}`, label: "Ver setlist" };
    case "material_new":
      return { href: `/material/${meetingId}`, label: "Ver material" };
    case "request_received":
      return { href: "/bandeja?tab=responder", label: "Ver pedidos" };
    case "request_answered":
      return {
        href: `/bandeja?tab=enviado${payload.requestId ? `#pedido-${payload.requestId}` : ""}`,
        label: "Ver pedidos",
      };
    case "review_pending":
    case "review_returned":
      return { href: `/cronograma/${meetingId}`, label: "Abrir el editor" };
    case "review_published":
      return { href: `/cronograma/${meetingId}/ver`, label: "Ver reunión" };
    case "meeting_observation":
      return {
        href: `/cronograma/${meetingId}/observacion`,
        label: "Ver observaciones",
      };
    case "feedback_mention":
      return { href: "/bandeja?tab=responder#feedback", label: "Ver feedback" };
    case "rehearsal_team_withdrawn":
      return payload.reinvite
        ? {
            href: `/cronograma/${meetingId}/personas`,
            label: "Invitar a otro equipo",
          }
        : null;
    case "rehearsal_accepted":
    case "rehearsal_declined":
      return {
        href: `/cronograma/${meetingId}/personas`,
        label: "Ver los equipos invitados",
      };
    case "live_replacement_declined":
      return {
        href: `/cronograma/${meetingId}/personas?reemplazos=1#reemplazos`,
        label: "Proponer a otra persona",
      };
    case "task_responsible_accepted":
    case "task_responsible_withdrawn":
    case "task_proposal_accepted":
    case "task_proposal_declined":
      return payload.teamId
        ? {
            href: `/mi-area?area=${encodeURIComponent(payload.teamId)}&meeting=${meetingId}`,
            label: "Ver las tareas",
          }
        : null;
    case "team_ready":
    case "team_published":
    case "team_pending":
      return {
        href: `/cronograma/${meetingId}/personas`,
        label: "Ver los puestos",
      };
    case "availability_asked":
      return {
        href: "/bandeja?tab=responder#disponibilidad",
        label: "Responder",
      };
    // Someone's post needs another person: straight to its assignment sheet.
    case "planner_unavailable_response":
    case "planner_unavailability_conflict":
    case "planner_unsure_pending":
      return assignmentId
        ? {
            href: `/cronograma/${meetingId}/personas?asignar=${assignmentId}`,
            label: "Reemplazar",
          }
        : null;
    default:
      return null;
  }
}
// Only notices about an assignment that is still offered can be answered.
export const canRespond = (kind: NoticeKind) =>
  kind === "assigned" ||
  kind === "schedule_changed" ||
  kind === "reminder_pending";
// Notices sent to planning about someone else's assignment.
export const isPlannerNotice = (kind: NoticeKind) =>
  kind.startsWith("planner_");
// A live message is only urgent for a short while: older or read ones stay
// in Avisos but no longer interrupt the screen.
export const LIVE_BANNER_MINUTES = 15;
export function latestLiveMessage(notices: AssignmentNotice[], now: number) {
  return (
    notices
      .filter(
        (n) =>
          n.kind === "live_message" &&
          !n.read_at &&
          now - Date.parse(n.created_at) <= LIVE_BANNER_MINUTES * 60000,
      )
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0] ??
    null
  );
}
