import { z } from "zod";
const instant = z.iso.datetime({ offset: true });
export const liveSnapshot = z.object({
  meetingId: z.uuid(),
  title: z.string(),
  revisionId: z.uuid(),
  timezone: z.string(),
  version: z.number().int().nonnegative(),
  status: z.enum(["ready", "running", "interrupted", "finished"]),
  canOperate: z.boolean(),
  canLead: z.boolean().default(false),
  // E15 T8: starts and closes (Responsable, Admin or a confirmed Integrante).
  canStartClose: z.boolean().default(false),
  startedAt: instant.nullable(),
  closedAt: instant.nullable(),
  // R-6: when the live was interrupted; the clock stands still from then.
  interruptedAt: instant.nullable().default(null),
  // R-9: who closed the meeting (operators only).
  closedBy: z.string().nullable().default(null),
  activeBlockId: z.uuid().nullable(),
  // Running part inside the active block (U6); null for simple blocks.
  activePartId: z.uuid().nullable().default(null),
  serverNow: instant,
  blocks: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      // "free" is time without an activity («Libre»).
      kind: z.enum(["activity", "free"]).optional(),
      // One-time guests (not directory people).
      guests: z
        .array(z.object({ name: z.string(), role: z.string() }))
        .default([]),
      durationSeconds: z.number().int().nonnegative(),
      plannedStart: instant,
      actualStart: instant.nullable(),
      actualEnd: instant.nullable(),
      status: z.enum(["pending", "running", "finished"]),
      // Sequential parts of the block (U6); empty for a simple block.
      parts: z
        .array(
          z.object({
            id: z.uuid(),
            title: z.string(),
            durationSeconds: z.number().int().nonnegative(),
            status: z.enum(["pending", "running", "finished"]),
            actualStart: instant.nullable(),
            actualEnd: instant.nullable(),
            personName: z.string().nullable(),
            // Operator only; other readers get null.
            note: z.string().nullable(),
            // Per-area indications: all for operators, the reader's own areas otherwise.
            areaNotes: z.record(z.string(), z.string()).default({}),
          }),
        )
        .default([]),
      // General indication: operators and who serves in the meeting; else null.
      liveNote: z.string().nullable().default(null),
      // Indications per team: only the ones this reader may see.
      areaIndications: z
        .array(z.object({ team: z.string(), body: z.string() }))
        .default([]),
      // Names only under the read_people rule; declines excluded.
      people: z
        .array(
          z.object({
            name: z.string().nullable(),
            team: z.string().nullable(),
            role: z.string().nullable(),
          }),
        )
        .default([]),
      // Participants and groups of the block (U5). A person's name follows the
      // same rule as `people`; a group is always shown by its name.
      participants: z
        .array(
          z.object({
            kind: z.enum(["person", "group"]),
            name: z.string().nullable(),
            role: z.string(),
          }),
        )
        .default([]),
      files: z
        .array(
          z.object({
            id: z.uuid(),
            title: z.string(),
            url: z.string().nullable(),
            hasFile: z.boolean(),
          }),
        )
        .default([]),
    }),
  ),
  // What «Volver» would reopen; null when there is nothing to undo.
  previousStep: z.object({ name: z.string() }).nullable().default(null),
  // One message on the stage at a time; visible to every live reader.
  stageMessage: z
    .object({ id: z.uuid(), body: z.string(), at: instant })
    .nullable()
    .default(null),
  // Teams an operator can address; empty for everyone else.
  messageTeams: z
    .array(z.object({ id: z.uuid(), name: z.string() }))
    .default([]),
  // Before the start only, and only for planning or operators.
  confirmations: z
    .object({
      unavailable: z.number().int().nonnegative(),
      pending: z.number().int().nonnegative(),
    })
    .nullable()
    .default(null),
});
export type LiveSnapshot = z.infer<typeof liveSnapshot>;
export const liveMessageInput = z
  .object({
    meetingId: z.uuid(),
    target: z.enum(["stage", "all", "team"]),
    teamId: z.uuid().nullable(),
    body: z.string().trim().min(1).max(80),
  })
  .refine((m) => (m.target === "team") === (m.teamId !== null), {
    path: ["teamId"],
  });
// Quick messages offered in the console; any text up to 80 characters works.
export const QUICK_MESSAGES = [
  "Estirar 2 min",
  "Ir cerrando",
  "Cortar ya",
  "Subir al escenario",
];
export const liveCommand = z.object({
  meetingId: z.uuid(),
  version: z.number().int().nonnegative(),
  requestId: z.uuid(),
  command: z.enum([
    "start",
    "next",
    "next_part",
    "previous",
    "finish_block",
    "close",
  ]),
});
export function liveTiming(snapshot: LiveSnapshot, now: number) {
  if (!Number.isFinite(now)) throw new Error("Reloj inválido");
  // An interruption is not execution: time stops at the instant it began.
  if (snapshot.status === "interrupted" && snapshot.interruptedAt)
    now = Math.min(now, Date.parse(snapshot.interruptedAt));
  let cursor = snapshot.closedAt
    ? Date.parse(snapshot.closedAt)
    : snapshot.status === "ready" && snapshot.blocks[0]
      ? // A late start pushes every estimate forward from now.
        Math.max(Date.parse(snapshot.blocks[0].plannedStart), now)
      : now;
  const blocks = snapshot.blocks.map((block) => {
    const start = block.actualStart ? Date.parse(block.actualStart) : cursor;
    const elapsed = block.actualStart
      ? Math.max(
          0,
          ((block.actualEnd
            ? Date.parse(block.actualEnd)
            : snapshot.closedAt
              ? Date.parse(snapshot.closedAt)
              : now) -
            start) /
            1000,
        )
      : 0;
    const end = block.actualEnd
      ? Date.parse(block.actualEnd)
      : block.actualStart
        ? Math.max(cursor, start + block.durationSeconds * 1000)
        : start + block.durationSeconds * 1000;
    if (block.status !== "finished") cursor = end;
    return {
      ...block,
      elapsedSeconds: Math.floor(elapsed),
      deviationSeconds: Math.round(
        (start - Date.parse(block.plannedStart)) / 1000,
      ),
      estimatedStart: start,
      estimatedEnd: end,
    };
  });
  return {
    blocks,
    eta:
      snapshot.status === "finished" ? Date.parse(snapshot.closedAt!) : cursor,
  };
}
type LiveBlock = LiveSnapshot["blocks"][number];
type LivePerson = LiveBlock["people"][number];
// «Quiénes intervienen»: assigned people plus participants and groups.
export function blockPeople(block: LiveBlock): LivePerson[] {
  return [
    ...block.people,
    ...block.participants.map((p) =>
      p.kind === "group"
        ? { name: p.role, team: "Participantes", role: null }
        : { name: p.name, team: "Participantes", role: p.role || null },
    ),
  ];
}
// Up to three people are named; a bigger group is summarised by team so the
// Sigue card keeps the same size for 2 or 30 people.
export function peopleSummary(people: LivePerson[]) {
  if (people.length <= 3)
    return {
      mode: "names" as const,
      people: people.map(
        (p) => `${p.name ?? "Persona asignada"}${p.role ? ` · ${p.role}` : ""}`,
      ),
    };
  const counts = new Map<string, number>();
  for (const p of people) {
    const team = p.team ?? "Sin equipo";
    counts.set(team, (counts.get(team) ?? 0) + 1);
  }
  return {
    mode: "teams" as const,
    total: people.length,
    teams: [...counts]
      .sort((a, b) => b[1] - a[1])
      .map(([team, count]) => `${team} (${count})`)
      .join(" · "),
  };
}
// Last stretch of the current activity in which the next team gets ready.
const PREPARE_SECONDS = 120;
// What the console highlights: the running activity (Ahora) and the one
// that follows (Sigue), with the states the operator acts on.
export function liveFocus(
  snapshot: LiveSnapshot,
  timing: ReturnType<typeof liveTiming>,
  now: number,
) {
  const active =
    timing.blocks.find((b) => b.id === snapshot.activeBlockId) ?? null;
  const next =
    snapshot.status === "finished"
      ? null
      : (timing.blocks.find((b) => b.status === "pending") ?? null);
  const remainingSeconds = active
    ? Math.max(0, active.durationSeconds - active.elapsedSeconds)
    : 0;
  // Free time is never "pasado de tiempo": it only delays what follows.
  const free = active?.kind === "free";
  return {
    active,
    next,
    first: snapshot.status === "ready",
    last: !!active && !next,
    remainingSeconds,
    free,
    // When the program resumes after free time.
    resumesAt: free ? (next?.estimatedStart ?? active.estimatedEnd) : null,
    overtimeSeconds:
      active && !free
        ? Math.max(0, active.elapsedSeconds - active.durationSeconds)
        : 0,
    prepare: !!active && !!next && remainingSeconds <= PREPARE_SECONDS,
    startsInSeconds: next
      ? Math.max(0, Math.round((next.estimatedStart - now) / 1000))
      : 0,
    delayedSeconds: next ? Math.max(0, next.deviationSeconds) : 0,
  };
}
export function durationLabel(seconds: number) {
  const rounded = Math.floor(Math.abs(seconds));
  const hours = Math.floor(rounded / 3600);
  const pad = (value: number) => String(value).padStart(2, "0");
  // Hours appear only when needed: most activities last under an hour.
  return `${seconds < 0 ? "−" : ""}${hours ? `${pad(hours)}:` : ""}${pad(Math.floor(rounded / 60) % 60)}:${pad(rounded % 60)}`;
}
function hoursAndMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
export type TimerStatus = {
  state: "ok" | "last-quarter" | "over";
  label: string;
};
// Green until the last quarter, then amber, then red once over. The label is
// always shown next to the color so it never carries the meaning alone.
export function timerStatus(
  focus: ReturnType<typeof liveFocus>,
): TimerStatus | null {
  const { active } = focus;
  if (!active || focus.free) return null;
  if (focus.overtimeSeconds > 0)
    return { state: "over", label: "Pasado de tiempo" };
  if (focus.remainingSeconds * 4 <= active.durationSeconds)
    return { state: "last-quarter", label: "Último cuarto" };
  return { state: "ok", label: "En hora" };
}
export function minutesLabel(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  if (total > 0 && total < 60) return `${total} s`;
  return hoursAndMinutes(Math.round(total / 60));
}
// Realtime Broadcast payload sent by the live_state trigger. It is a hint that
// a newer state exists: the full snapshot is still read through the RPC.
const liveBroadcast = z.object({
  version: z.number().int().nonnegative(),
  status: z.enum(["running", "finished", "interrupted"]),
  activeBlockId: z.uuid().nullable(),
  serverNow: instant,
  startedAt: instant,
});
// A stage message changes the meeting without raising its version: then the
// hour of the announcement tells whether this screen already read it.
export function liveBroadcastAdvance(
  payload: unknown,
  current: Pick<LiveSnapshot, "version" | "serverNow">,
) {
  const parsed = liveBroadcast.safeParse(payload);
  if (!parsed.success) return false;
  const { version, serverNow } = parsed.data;
  return (
    version > current.version ||
    (version === current.version &&
      Date.parse(serverNow) > Date.parse(current.serverNow))
  );
}
// Who may operate: one controller at a time (null holder = anyone who operates).
export const liveControl = z.object({
  hasController: z.boolean(),
  isMe: z.boolean(),
  takenAt: instant.nullable(),
  // Optional so a console older than the migration keeps parsing.
  controllerName: z.string().nullable().optional(),
});
export type LiveControl = z.infer<typeof liveControl>;
// Etapa 10: señal de vida y aviso de desconexión (get_live_relay).
export const liveRelay = liveControl.extend({
  silentSeconds: z.number().int().nonnegative().nullable(),
  lost: z.boolean(),
  substituteName: z.string().nullable(),
  isSubstitute: z.boolean(),
  // E15: the substitute alone may take it until 60 s since the last signal.
  offerActive: z.boolean().default(false),
  offerSecondsLeft: z.number().int().nonnegative().nullable().default(null),
  // E15 T8: the control was taken away (faculty turned off); shown until «Entendido».
  controlRevoked: z.boolean().default(false),
  // E15 T10: why it was lost: faculty turned off or no longer confirmed.
  controlRevokedReason: z
    .enum(["faculty", "confirmation"])
    .nullable()
    .default(null),
  // E15 T9: a handover offer waiting for the recipient's tap (2 minutes).
  handover: z
    .object({
      pending: z.boolean(),
      toMe: z.boolean(),
      byMe: z.boolean(),
      toName: z.string().nullable(),
      secondsLeft: z.number().int().nonnegative(),
      // How the own offer ended, until «Entendido» or a new offer.
      outcome: z.enum(["declined", "expired"]).nullable().default(null),
      toUserId: z.uuid().nullable().default(null),
    })
    .default({
      pending: false,
      toMe: false,
      byMe: false,
      toName: null,
      secondsLeft: 0,
      outcome: null,
      toUserId: null,
    }),
});
export type LiveRelay = z.infer<typeof liveRelay>;
export const LIVE_HEARTBEAT_MS = 5000;
// An operator may act unless someone else currently holds control.
export function canActAsController(control: LiveControl | null) {
  return !control?.hasController || control.isMe;
}

// E15 T4: pedido de «Interrumpir jornada» (get_live_interruption).
export const liveInterruption = z.object({
  pending: z.boolean(),
  requestedByName: z.string().nullable(),
  answer: z.enum(["finish", "interrupt"]).nullable(),
  secondsSinceRequest: z.number().int().nonnegative().nullable(),
  canConfirm: z.boolean(),
  isController: z.boolean(),
});
export type LiveInterruption = z.infer<typeof liveInterruption>;

// E15 T5: qué se puede hacer al reanudar (get_live_resume_options).
export const liveResumeOptions = z.object({
  interrupted: z
    .object({
      id: z.uuid(),
      name: z.string(),
      durationSeconds: z.number().int().nonnegative(),
      executedSeconds: z.number().int().nonnegative(),
      remainingSeconds: z.number().int().nonnegative(),
    })
    .nullable(),
  pending: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      durationSeconds: z.number().int().nonnegative(),
    }),
  ),
});
export type LiveResumeOptions = z.infer<typeof liveResumeOptions>;

// E15 T7: cambios del programa pendientes de aplicar (get_live_pending_changes).
const livePendingSummary = z.object({
  added: z.array(z.string()),
  removed: z.array(z.string()),
  changed: z.array(z.string()),
  reordered: z.boolean(),
  currentChanged: z.boolean(),
  currentRemoved: z.boolean(),
});
export const livePendingChanges = z.object({
  pending: z.boolean(),
  revisionId: z.uuid().optional(),
  sentAt: instant.optional(),
  sentByName: z.string().nullable().optional(),
  isController: z.boolean().optional(),
  summary: livePendingSummary.optional(),
});
export type LivePendingChanges = z.infer<typeof livePendingChanges>;
// get_live_change_history: who sent / applied / withdrew changes and when.
export const liveChangeHistory = z.array(
  z.object({
    kind: z.enum(["sent", "withdrawn", "applied"]),
    at: instant,
    byName: z.string().nullable(),
    includeCurrent: z.boolean().nullable(),
    summary: livePendingSummary.nullable(),
  }),
);
export type LiveChangeHistory = z.infer<typeof liveChangeHistory>;
