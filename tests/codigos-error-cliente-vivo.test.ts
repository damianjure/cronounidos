// PR C, grupo 2 (en vivo): las acciones del modo en vivo leen el código del
// error de la base, no su texto. Cada caso corre con el código (migración
// aplicada) y con el texto viejo (respaldo vivo): el mensaje visible es el mismo.
import { beforeEach, describe, expect, it, vi } from "vitest";
const { access } = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "Mozilla/5.0" }),
}));
import {
  applyLiveChanges,
  controlLive,
  handOverLive,
  interruptLive,
  operateLive,
  readLiveCandidates,
  resumeLive,
  sendLiveChanges,
  sendLiveMessage,
  setLiveSubstitute,
} from "@/lib/live-actions";
import { liveReadFailure } from "@/lib/live/errors";
import type { DbErrorKey } from "@/lib/db-errors";
import { dbErrorVariants, otherDbError } from "./helpers/db-error-variants";

const meeting = "11111111-1111-4111-8111-111111111111";
const user = "22222222-2222-4222-8222-222222222222";
const revision = "33333333-3333-4333-8333-333333333333";
const fallback = /No se pudo|Revisá tu conexión/;

let rpc: ReturnType<typeof vi.fn>;
beforeEach(() => {
  rpc = vi.fn();
  access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc },
  });
});
// Toda RPC falla con `error`, salvo el registro de diagnóstico.
const failWith = (error: unknown) =>
  rpc.mockImplementation(async (fn: string) =>
    fn === "record_diagnostic_event" ? { error: null } : { data: null, error },
  );
const text = (r: unknown) => (r as { message?: string }).message ?? "";

type Case = [
  name: string,
  key: DbErrorKey,
  run: () => Promise<unknown>,
  expected: RegExp,
];
const operate = () =>
  operateLive({
    meetingId: meeting,
    version: 3,
    requestId: user,
    command: "next",
  });
const say = () =>
  sendLiveMessage({
    meetingId: meeting,
    target: "all",
    teamId: null,
    body: "Hola",
  });

const cases: Case[] = [
  ["operateLive", "forbidden", operate, /No tenés permiso para operar/],
  [
    "operateLive",
    "leadOnly",
    operate,
    /Solo el Coordinador de reunión o Admin/,
  ],
  [
    "operateLive",
    "anotherController",
    operate,
    /Otra persona tiene el control/,
  ],
  [
    "operateLive",
    "confirmationRequiredToStartOrClose",
    operate,
    /estar confirmado/,
  ],
  ["operateLive", "confirmationRequired", operate, /estar confirmado/],
  [
    "operateLive",
    "liveVersionConflict",
    operate,
    /Otro operador cambió la reunión/,
  ],
  [
    "operateLive",
    "requestConflict",
    operate,
    /Otro operador cambió la reunión/,
  ],
  ["sendLiveMessage", "forbidden", say, /Solo quien opera en vivo/],
  ["sendLiveMessage", "liveNotLive", say, /ya se cerró/],
  [
    "readLiveCandidates",
    "forbidden",
    () => readLiveCandidates(meeting),
    /No tenés permiso para ver esta lista/,
  ],
  [
    "handOverLive",
    "invalidRecipient",
    () => handOverLive(meeting, user),
    /no puede recibir el control/,
  ],
  [
    "handOverLive",
    "notController",
    () => handOverLive(meeting, user),
    /Ya no tenés el control/,
  ],
  [
    "handOverLive",
    "forbidden",
    () => handOverLive(meeting, user),
    /no permite ceder el control/,
  ],
  [
    "controlLive(accept)",
    "confirmationRequired",
    () => controlLive(meeting, "accept"),
    /aceptar el control tenés que estar confirmado/,
  ],
  [
    "controlLive(accept)",
    "forbidden",
    () => controlLive(meeting, "accept"),
    /no permite aceptar el control/,
  ],
  [
    "controlLive(take)",
    "notController",
    () => controlLive(meeting, "release"),
    /Ya no tenés el control/,
  ],
  [
    "controlLive(take)",
    "meetingNotRunning",
    () => controlLive(meeting, "take"),
    /no está en curso/,
  ],
  [
    "controlLive(take)",
    "confirmationRequiredToControl",
    () => controlLive(meeting, "take"),
    /tomar el control tenés que estar confirmado|estar confirmado/,
  ],
  [
    "controlLive(take)",
    "forbidden",
    () => controlLive(meeting, "take"),
    /no permite tomar el control/,
  ],
  [
    "setLiveSubstitute",
    "liveAlreadyStarted",
    () => setLiveSubstitute(meeting, user),
    /ya empezó/,
  ],
  [
    "setLiveSubstitute",
    "invalidSubstitute",
    () => setLiveSubstitute(meeting, user),
    /no puede tomar el control/,
  ],
  [
    "interruptLive",
    "controllerAnswerRequired",
    () => interruptLive(meeting, "request"),
    /Falta la respuesta/,
  ],
  [
    "interruptLive",
    "interruptionAlreadyRequested",
    () => interruptLive(meeting, "request"),
    /interrupción pendiente/,
  ],
  [
    "interruptLive",
    "meetingNotRunning",
    () => interruptLive(meeting, "request"),
    /no está en curso/,
  ],
  [
    "interruptLive",
    "noPendingInterruption",
    () => interruptLive(meeting, "cancel"),
    /ya no está pendiente/,
  ],
  [
    "interruptLive",
    "forbidden",
    () => interruptLive(meeting, "request"),
    /No tenés permiso para esta acción/,
  ],
  [
    "resumeLive",
    "meetingNotInterrupted",
    () => resumeLive(meeting, null, null),
    /ya no está interrumpida/,
  ],
  [
    "resumeLive",
    "invalidRemainingTime",
    () => resumeLive(meeting, null, 60),
    /tiempo restante/,
  ],
  [
    "resumeLive",
    "activityChoiceRequired",
    () => resumeLive(meeting, null, null),
    /Elegí si se continúa/,
  ],
  [
    "resumeLive",
    "invalidActivity",
    () => resumeLive(meeting, revision, null),
    /actividad ya no está pendiente/,
  ],
  [
    "resumeLive",
    "forbidden",
    () => resumeLive(meeting, null, null),
    /No tenés permiso para esta acción/,
  ],
  [
    "applyLiveChanges",
    "anotherController",
    () => applyLiveChanges(meeting, revision, true),
    /Solo quien controla el vivo/,
  ],
  [
    "applyLiveChanges",
    "pendingChangesChanged",
    () => applyLiveChanges(meeting, revision, true),
    /cambios pendientes se actualizaron/,
  ],
  [
    "applyLiveChanges",
    "currentActivityRemoved",
    () => applyLiveChanges(meeting, revision, true),
    /quitan la actividad en curso/,
  ],
  [
    "applyLiveChanges",
    "meetingNotRunning",
    () => applyLiveChanges(meeting, revision, true),
    /no está en curso/,
  ],
  [
    "sendLiveChanges",
    "publishPermissionRequired",
    () => sendLiveChanges(meeting),
    /permiso de publicar/,
  ],
  [
    "sendLiveChanges",
    "liveNotLive",
    () => sendLiveChanges(meeting),
    /todavía no empezó en vivo/,
  ],
  [
    "sendLiveChanges",
    "forbidden",
    () => sendLiveChanges(meeting),
    /No tenés permiso para esta acción/,
  ],
];

describe("acciones del vivo", () => {
  for (const [name, key, run, expected] of cases)
    for (const { label, error } of dbErrorVariants(key))
      it(`${name}: ${key} por ${label}`, async () => {
        failWith(error);
        expect(text(await run())).toMatch(expected);
      });
  it("un error ajeno no se toma por ninguno de ellos", async () => {
    failWith(otherDbError);
    for (const [, , run, expected] of cases) {
      const said = text(await run());
      expect(said).toMatch(fallback);
      expect(said).not.toMatch(expected);
    }
  });
});

// El nombre que queda en el diagnóstico también sale del código.
describe("nombre del diagnóstico", () => {
  const stored = () =>
    rpc.mock.calls
      .filter(([fn]) => fn === "record_diagnostic_event")
      .map(([, a]) => (a as { p_name: string }).p_name);
  const names: [DbErrorKey, () => Promise<unknown>, string][] = [
    ["leadOnly", operate, "lead_only"],
    ["anotherController", operate, "another_controller"],
    ["liveVersionConflict", operate, "conflict"],
    ["requestConflict", operate, "conflict"],
    ["forbidden", operate, "forbidden"],
    ["notController", () => controlLive(meeting, "take"), "not_controller"],
    ["meetingNotRunning", () => controlLive(meeting, "take"), "not_running"],
    ["forbidden", () => controlLive(meeting, "take"), "forbidden"],
  ];
  for (const [key, run, name] of names)
    for (const { label, error } of dbErrorVariants(key))
      it(`${key} por ${label} → ${name}`, async () => {
        failWith(error);
        await run();
        expect(stored()).toEqual([name]);
      });
});

describe("liveReadFailure", () => {
  for (const { label, error } of dbErrorVariants("forbidden"))
    it(`sin permiso por ${label}`, () =>
      expect(liveReadFailure(error)).toMatchObject({
        denied: true,
        unavailable: false,
      }));
  for (const { label, error } of dbErrorVariants("publishedMeetingRequired"))
    it(`reunión sin publicar por ${label}`, () =>
      expect(liveReadFailure(error)).toMatchObject({
        denied: false,
        unavailable: true,
      }));
  it("la red caída se sigue distinguiendo por el texto del transporte (no viene de la base)", () =>
    expect(
      liveReadFailure({ message: "TypeError: fetch failed" }),
    ).toMatchObject({
      message: "Sin conexión. Revisá tu internet.",
    }));
  it("un error ajeno no es permiso ni reunión sin publicar", () =>
    expect(liveReadFailure(otherDbError)).toMatchObject({
      denied: false,
      unavailable: false,
    }));
});
