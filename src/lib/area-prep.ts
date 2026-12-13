import { z } from "zod";
import { argentinaDate } from "@/lib/schedule-list";

export const areaStates = ["pending", "ready", "not_involved"] as const;
export type AreaState = (typeof areaStates)[number];
const stateNames: Record<AreaState, string> = {
  pending: "Pendiente",
  ready: "Lista",
  not_involved: "No interviene",
};
export const stateLabel = (state: AreaState) => stateNames[state];
export const stateTone = (state: AreaState) =>
  state === "pending" ? "pending" : state === "ready" ? "success" : "neutral";

type ProgressTask = { required: boolean; done: boolean };
/** Only Necesarias count toward the area state (A20 precisions). */
export function areaProgress(tasks: ProgressTask[]) {
  const required = tasks.filter((t) => t.required);
  const done = required.filter((t) => t.done).length;
  return {
    required: required.length,
    done,
    label: required.length
      ? `${done} de ${required.length} necesarias`
      : "Sin tareas necesarias",
  };
}

/**
 * Same rule as private.recompute_area_state (the database is the authority;
 * this drives previews and tests): Lista when every Necesaria is done and there
 * is at least one; undoing or adding a Necesaria drops Lista; new work wakes a
 * No interviene area (A36). Coverage of people plays no part.
 */
export function nextAreaState(
  current: AreaState,
  tasks: ProgressTask[],
  newWork: boolean,
): AreaState {
  const { required, done } = areaProgress(tasks);
  let state = newWork && current === "not_involved" ? "pending" : current;
  if (state === "pending" && required > 0 && required === done) state = "ready";
  else if (state === "ready" && required > done) state = "pending";
  return state;
}

const assignee = z.object({
  personId: z.uuid(),
  name: z.string(),
  responsible: z.boolean(),
  hasAccount: z.boolean(),
  // A restored task whose person left the team waits for review (E18 T13).
  reviewPending: z.boolean().default(false),
});
const areaTask = z.object({
  id: z.uuid(),
  title: z.string(),
  note: z.string().nullable(),
  required: z.boolean(),
  done: z.boolean(),
  doneAt: z.string().nullable(),
  doneByProduction: z.boolean(),
  canClose: z.boolean(),
  // Deadline (a Buenos Aires day) and whether it already passed (E18).
  dueDate: z.string().nullable().default(null),
  overdue: z.boolean().default(false),
  // «No puedo hacerla» (E18 T2): the task has no responsible until someone accepts.
  needsResponsible: z.boolean().default(false),
  canSayCantDo: z.boolean().default(false),
  offer: z
    .object({
      id: z.uuid(),
      personName: z.string(),
      mine: z.boolean(),
      canCancel: z.boolean(),
    })
    .nullable()
    .default(null),
  assignees: z.array(assignee),
});
export type AreaTask = z.infer<typeof areaTask>;
const areaProposal = z.object({
  id: z.uuid(),
  title: z.string(),
  note: z.string().nullable(),
  required: z.boolean(),
  mine: z.boolean(),
  canDecide: z.boolean(),
});
const cancelledTask = z.object({
  id: z.uuid(),
  title: z.string(),
  reason: z.string().nullable(),
  cancelledAt: z.string().nullable(),
});
const deletedTask = z.object({
  id: z.uuid(),
  title: z.string(),
  reason: z.string().nullable(),
  deletedAt: z.string().nullable(),
});
export const areaPrepSchema = z.object({
  meetingId: z.string(),
  teamId: z.string(),
  state: z.enum(areaStates),
  canManage: z.boolean(),
  // Who is looking, and who may be asked to take a task over (has an account).
  me: z.uuid().nullable().default(null),
  proposable: z.array(z.uuid()).default([]),
  // Who may cancel or reactivate tasks (Responsable, Administración, or Programa
  // when the team has no Responsable).
  canCancel: z.boolean().default(false),
  tasks: z.array(areaTask),
  cancelled: z.array(cancelledTask).default([]),
  // Only Administración receives deleted tasks (to restore them).
  deleted: z.array(deletedTask).default([]),
  // Proposed tasks (S7) stay apart from tasks; the screen for them is a later slice.
  proposals: z.array(areaProposal).default([]),
});

export const areaOverviewSchema = z.array(
  z.object({
    teamId: z.uuid(),
    name: z.string(),
    state: z.enum(areaStates),
    required: z.number(),
    requiredDone: z.number(),
  }),
);

export const indicationRows = z.array(
  z.object({
    blockKey: z.uuid(),
    teamId: z.uuid().nullable(),
    body: z.string(),
    updatedByName: z.string().nullable(),
    updatedAt: z.string(),
  }),
);

export const areaTeamSchema = z.object({
  members: z.array(
    z.object({
      userId: z.uuid(),
      // Tanda 6: absent until the migration runs, and then the row has no
      // «Consultar».
      personId: z.uuid().nullish(),
      name: z.string(),
      level: z.enum(["responsible", "collaborator"]),
      faculties: z.array(z.string()).default([]),
    }),
  ),
  candidates: z.array(z.object({ userId: z.uuid(), name: z.string() })),
  canManageMembers: z.boolean().default(false),
  canNameResponsible: z.boolean().default(false),
  // Un equipo sin area_key (propio) llega con null: cuenta como falso.
  isProgramTeam: z
    .boolean()
    .nullish()
    .transform((v) => v ?? false),
});

export const manageableTeamsSchema = z.array(
  z.object({
    teamId: z.uuid(),
    name: z.string(),
    areaKey: z.string().nullable(),
    programManaged: z.boolean(),
    hasResponsible: z.boolean(),
  }),
);

/** Reason typed when cancelling or deleting a task: required, up to 300 letters. */
export const taskReason = z.string().trim().min(1).max(300);

/** Due date typed in the task form: empty clears it. */
export const dueDateInput = z.preprocess(
  (v) => (v === "" || v === undefined || v === null ? null : v),
  z.iso.date().nullable(),
);

const text = (max: number) => z.string().trim().max(max);
export const saveTaskInput = z
  .object({
    title: text(120).min(1),
    note: z
      .preprocess(
        (v) => (v === "" || v === undefined ? null : v),
        text(1000).nullable(),
      )
      .default(null),
    required: z.preprocess(
      (v) => v === "on" || v === true || v === "true",
      z.boolean(),
    ),
    people: z.array(z.uuid()).max(20).default([]),
    responsible: z
      .preprocess(
        (v) => (v === "" || v === undefined ? null : v),
        z.uuid().nullable(),
      )
      .default(null),
  })
  // The one who closes is also assigned: choosing «cierra» used to be rejected
  // when the person was not ticked (acta L1562).
  .transform((v) => ({
    ...v,
    people:
      v.responsible && !v.people.includes(v.responsible)
        ? [...v.people, v.responsible]
        : v.people,
  }))
  .refine((v) => v.people.length <= 20, {
    message: "Una tarea admite hasta 20 personas.",
    path: ["people"],
  });

/**
 * R-16: a deadline before today (Buenos Aires day) makes the task be born
 * «Vencida». The form says so before saving; it never blocks.
 */
export function pastDueWarning(due: string, now: Date = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return null;
  const today = argentinaDate(now);
  return due < today
    ? "Esa fecha ya pasó: la tarea va a quedar Vencida desde que la guardes."
    : null;
}

/** R-15: my unfinished tasks, as Inicio reads them (public.my_open_tasks). */
export const myOpenTasksSchema = z.array(
  z.object({
    taskId: z.uuid(),
    title: z.string(),
    required: z.boolean(),
    dueDate: z.string().nullable(),
    overdue: z.boolean(),
    meetingId: z.uuid(),
    meetingTitle: z.string(),
    meetingDate: z.string(),
    teamId: z.uuid(),
    teamName: z.string(),
  }),
);
