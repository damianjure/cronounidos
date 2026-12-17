// PR C, grupo 3 (dotación, disponibilidad y confirmaciones): cada decisión que
// miraba el texto del error de la base lee ahora el código. Por cada clave se
// prueba el código (migración aplicada) y el texto viejo (respaldo vivo): lo
// que ve la persona es lo mismo, y distinto del caso de un error ajeno.
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  notice: vi.fn(),
  pending: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
  RedirectType: { replace: "replace" },
}));
import {
  decideSwapFromNotice,
  requestSwapFromNotice,
} from "@/app/(interno)/avisos/actions";
import {
  addUnavailability,
  justifyUnavailable,
} from "@/app/(interno)/disponibilidad/actions";
import {
  editTeamResponsible,
  saveTeamNotes,
} from "@/app/(interno)/cronograma/[id]/equipos/[teamId]/actions";
import { claimTask } from "@/app/(interno)/cronograma/[id]/ver/actions";
import { availabilityError } from "@/lib/availability/dates";
import {
  confirmParticipant,
  removeParticipant,
} from "@/lib/participant-actions";
import { adjustPosition, justifyConflict } from "@/lib/staffing-actions";
import {
  respondAssignments,
  setAssignmentNote,
} from "@/lib/confirmation-actions";
import { justifyIfGiven } from "@/lib/justify-unavailable";
import { loadPositionsBoard, type ApprovedAccess } from "@/lib/staffing/board";
import { loadParticipantsBoard } from "@/lib/staffing/participants-board";
import { DB_ERRORS, type DbErrorKey } from "@/lib/db-errors";
import { dbErrorVariants, otherDbError } from "./helpers/db-error-variants";

const u = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [notice, assignment, meeting, person, row, participant, position] = [
  1, 2, 3, 4, 5, 6, 7,
].map(u);
const form = (values: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
};
// Lo que se ve: el resultado devuelto o la redirección que se lanza.
async function seen(run: () => Promise<unknown>) {
  try {
    return JSON.stringify(await run());
  } catch (e) {
    return (e as Error).message;
  }
}
// El error que dejan las RPC fallidas; el aviso y la justificación no fallan.
let noticeKind = "assigned";
const failWith = (error: unknown) =>
  m.rpc.mockImplementation(async () => ({ data: null, error }));

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: m.rpc,
      from: (table: string) =>
        table === "assignment_notifications"
          ? { select: () => ({ eq: () => ({ maybeSingle: m.notice }) }) }
          : {
              select: () => ({
                eq: () => ({ eq: () => ({ maybeSingle: m.pending }) }),
              }),
            },
    },
  });
  m.notice.mockImplementation(async () => ({
    data: {
      id: notice,
      kind: noticeKind,
      assignment_id: assignment,
      meeting_id: meeting,
    },
    error: null,
  }));
  m.pending.mockResolvedValue({ data: { id: row }, error: null });
});

type Case = [
  name: string,
  key: DbErrorKey,
  run: () => Promise<unknown>,
  expected: RegExp,
];
const swap = () => {
  noticeKind = "assigned";
  return requestSwapFromNotice(
    form({ noticeId: notice, personId: person, note: "x" }),
  );
};
const decide = () => {
  noticeKind = "planner_swap_request";
  return decideSwapFromNotice(form({ noticeId: notice, decision: "approve" }));
};
const unav = () =>
  addUnavailability(
    { message: "" },
    form({
      personId: person,
      startsOn: "2029-12-01",
      endsOn: "2029-12-02",
      note: "Viaje",
    }),
  );
const justify = () => justifyUnavailable(meeting, person, "Motivo suficiente");
const claim = () => claimTask(form({ meetingId: meeting, taskId: row }));
const confirm = () =>
  confirmParticipant(
    form({
      meetingId: meeting,
      participantId: participant,
      status: "confirmed",
      expectedVersion: "3",
    }),
  );
const remove = () =>
  removeParticipant(
    form({
      meetingId: meeting,
      participantId: participant,
      expectedVersion: "3",
    }),
  );
const conflict = () =>
  justifyConflict(
    { message: "" },
    form({
      meetingId: meeting,
      fingerprint: "a".repeat(32),
      reason: "Motivo suficiente",
    }),
  );
const adjust = () =>
  adjustPosition(
    form({
      meetingId: meeting,
      positionId: position,
      version: "2",
      priority: "required",
      operation: "priority",
      ack: "yes",
    }),
  );
const respond = () =>
  respondAssignments(
    form({
      meetingId: meeting,
      personId: person,
      status: "confirmed",
      expected: JSON.stringify([
        { id: assignment, status: "pending", respondedAt: null },
      ]),
    }),
  );
const note = () =>
  setAssignmentNote(
    form({ assignmentId: assignment, meetingId: meeting, note: "Nota" }),
  );

const [team, block] = [8, 9].map(u);
const responsible = (extra: Record<string, string> = {}) =>
  editTeamResponsible(
    form({
      meetingId: meeting,
      teamId: team,
      blockId: block,
      version: "2",
      action: "remove",
      assignmentId: assignment,
      ...extra,
    }),
  );
const teamNotes = () =>
  saveTeamNotes(
    form({
      meetingId: meeting,
      teamId: team,
      blockId: block,
      version: "2",
      notes: "Notas",
    }),
  );

const cases: Case[] = [
  [
    "editTeamResponsible",
    "versionConflict",
    () => responsible(),
    /error=conflicto/,
  ],
  [
    "editTeamResponsible",
    "personUnavailable",
    () => responsible(),
    /error=disponibilidad/,
  ],
  [
    "editTeamResponsible (motivo)",
    "invalidReason",
    () =>
      responsible({
        action: "add",
        personId: person,
        unavailableReason: "Motivo suficiente",
      }),
    /error=motivo/,
  ],
  ["saveTeamNotes", "versionConflict", teamNotes, /error=conflicto/],
  ["requestSwap", "swapAlreadyPending", swap, /cambio-pendiente/],
  ["requestSwap", "invalidSwap", swap, /error=vigente/],
  ["decideSwap", "swapNotPending", decide, /error=resuelto/],
  ["decideSwap", "swapStale", decide, /error=resuelto/],
  ["decideSwap", "personUnavailable", decide, /error=disponibilidad/],
  ["addUnavailability", "invalidRange", unav, /./],
  ["addUnavailability", "invalidNote", unav, /./],
  ["addUnavailability", "forbidden", unav, /./],
  [
    "justifyUnavailable",
    "forbidden",
    justify,
    /No tenés permiso para asignar a esta persona/,
  ],
  ["claimTask", "alreadyTaken", claim, /tarea=tomada\b(?!-)/],
  ["claimTask", "meetingClosed", claim, /tarea=cerrada/],
  ["claimTask", "forbidden", claim, /tarea=permiso/],
  ["confirmParticipant", "forbidden", confirm, /error=permiso/],
  [
    "confirmParticipant",
    "participantVersionConflict",
    confirm,
    /error=conflicto/,
  ],
  [
    "removeParticipant",
    "participantVersionConflict",
    remove,
    /error=conflicto/,
  ],
  ["confirmParticipant", "meetingClosed", confirm, /error=cerrada/],
  ["justifyConflict", "invalidReason", conflict, /motivo/],
  ["justifyConflict", "conflictChanged", conflict, /./],
  ["justifyConflict", "versionConflict", conflict, /./],
  ["adjustPosition", "staffingConflict", adjust, /./],
  ["respondAssignments", "confirmationConflict", respond, /error=conflicto/],
  ["setAssignmentNote", "meetingClosed", note, /error=cerrada/],
];

describe("acciones de dotación, disponibilidad y confirmaciones", () => {
  for (const [name, key, run, expected] of cases)
    for (const { label, error } of dbErrorVariants(key))
      it(`${name}: ${key} por ${label}`, async () => {
        const base = await (async () => {
          failWith({ code: "P0001", message: DB_ERRORS[key].messages[0] });
          return seen(run);
        })();
        failWith(error);
        const got = await seen(run);
        expect(got).toMatch(expected);
        expect(got).toBe(base); // el código decide igual que el texto viejo
        failWith(otherDbError);
        expect(await seen(run)).not.toBe(base); // y un error ajeno no
      });
});

describe("availabilityError", () => {
  const table: [DbErrorKey, string][] = [
    ["alreadyAssigned", "asignada"],
    ["notRequested", "noconsultada"],
    ["invalidDates", "fechas"],
    ["forbidden", "permiso"],
  ];
  for (const [key, expected] of table)
    for (const { label, error } of dbErrorVariants(key))
      it(`${key} por ${label} → ${expected}`, () =>
        expect(availabilityError(error)).toBe(expected));
  it("un error ajeno → guardar", () =>
    expect(availabilityError(otherDbError)).toBe("guardar"));
});

describe("el motivo de la justificación conserva el código de la base", () => {
  const client = (error: unknown) =>
    ({ rpc: async () => ({ data: null, error }) }) as never;
  it("un rechazo de la base llega con su código", async () => {
    const rejected = await justifyIfGiven(
      client({ code: "42501", message: "mensaje reescrito" }),
      meeting,
      person,
      "Motivo suficiente",
    );
    expect(rejected).toEqual({ code: "42501", message: "mensaje reescrito" });
  });
  it("un motivo fuera de largo se rechaza como «Invalid reason» con su código", async () => {
    const rejected = await justifyIfGiven(
      client(null),
      meeting,
      person,
      "x".repeat(5000),
    );
    expect(rejected).toEqual({
      code: DB_ERRORS.invalidReason.code,
      message: "Invalid reason",
    });
  });
});

describe("tableros: sin permiso por código o por texto", () => {
  const access = { client: {}, orgId: u(9) } as unknown as ApprovedAccess;
  for (const { label, error } of dbErrorVariants("forbidden")) {
    it(`loadPositionsBoard → null (${label})`, async () => {
      const read = Promise.resolve({ data: null, error });
      expect(
        await loadPositionsBoard(access, meeting, undefined, read as never),
      ).toBeNull();
    });
  }
  it("loadPositionsBoard con un error ajeno no se toma por «sin permiso»", async () => {
    const read = Promise.resolve({ data: null, error: otherDbError });
    await expect(
      loadPositionsBoard(access, meeting, undefined, read as never),
    ).rejects.toThrow(/No se pudieron consultar los puestos/);
  });
});

describe("tablero de participantes: sin permiso por código o por texto", () => {
  const board = (error: unknown) =>
    loadParticipantsBoard(
      {
        client: { rpc: async () => ({ data: null, error }) },
        orgId: u(9),
      } as unknown as ApprovedAccess,
      meeting,
      async () => ({ revisionId: null }),
    );
  for (const { label, error } of dbErrorVariants("forbidden"))
    it(`${label} → null`, async () => expect(await board(error)).toBeNull());
  it("un error ajeno no se toma por «sin permiso»", async () => {
    await expect(board(otherDbError)).rejects.toThrow(
      /No se pudieron verificar los permisos/,
    );
  });
});
