// PR C, grupo 4 (personas, equipos, accesos y ensayos): cada decisión que
// miraba el texto del error de la base lee ahora el código. Por cada clave se
// prueba el código (migración aplicada) y el texto viejo (respaldo vivo): lo
// que ve la persona es lo mismo, y distinto del caso de un error ajeno.
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
import { createTeam } from "@/app/(interno)/personas/new-team-actions";
import { markTeamReady } from "@/app/(interno)/mi-area/equipo/actions";
import {
  cancelTeamPersonRequest,
  askTeamPerson,
  resolveTeamPersonRequest,
} from "@/app/(interno)/team-person-request-actions";
import {
  isForbidden,
  rehearsalError,
  rehearsalErrorCode,
} from "@/lib/rehearsal";
import { DB_ERRORS, type DbErrorKey } from "@/lib/db-errors";
import { dbErrorVariants, otherDbError } from "./helpers/db-error-variants";

const u = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [team, meeting, request] = [1, 2, 3].map(u);
const form = (values: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
};
async function seen(run: () => Promise<unknown>) {
  try {
    return JSON.stringify(await run());
  } catch (e) {
    return (e as Error).message;
  }
}
const failWith = (error: unknown) =>
  m.rpc.mockImplementation(async () => ({ data: null, error }));
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: u(9),
    client: {
      rpc: m.rpc,
      // createTeam: no repeated name, and the table refuses like the function.
      from: () => ({
        select: () => ({ eq: async () => ({ data: [], error: null }) }),
        insert: () => ({ select: () => ({ single: () => m.rpc() }) }),
      }),
    },
  });
});

type Case = [string, DbErrorKey, () => Promise<unknown>, RegExp];
const create = () => createTeam({ name: "Equipo nuevo", roles: [] });
const ready = () =>
  markTeamReady(form({ team, meeting, confirmed: "1", back: "equipo" }));
const ask = () =>
  askTeamPerson({
    team,
    person: null,
    firstName: "Ana",
    lastName: "Ficticia",
    note: "",
    email: null,
    request,
  });
const cancel = () => cancelTeamPersonRequest({}, form({ request }));
const resolve = () =>
  resolveTeamPersonRequest({}, form({ request, decision: "accept", note: "" }));

const cases: Case[] = [
  ["createTeam", "invalidName", create, /reservado/],
  ["createTeam", "forbidden", create, /No tenés permiso para este cambio/],
  ["markTeamReady", "meetingClosed", ready, /error=cerrada/],
  ["markTeamReady", "forbidden", ready, /error=permiso/],
  ["askTeamPerson", "teamWithoutResponsible", ask, /no hace falta pedir/],
  ["askTeamPerson", "requestAlreadyExists", ask, /pedido pendiente/],
  ["askTeamPerson", "tooManyPendingRequests", ask, /demasiados pedidos/],
  ["askTeamPerson", "forbidden", ask, /No tenés permiso para esto/],
  [
    "cancelTeamPersonRequest",
    "forbidden",
    cancel,
    /No tenés permiso para esto/,
  ],
  [
    "resolveTeamPersonRequest",
    "duplicate",
    resolve,
    /Ya hay una persona con ese nombre/,
  ],
  [
    "resolveTeamPersonRequest",
    "forbidden",
    resolve,
    /No tenés permiso para esto/,
  ],
];

describe("acciones de personas, equipos y accesos", () => {
  for (const [name, key, run, expected] of cases)
    for (const { label, error } of dbErrorVariants(key))
      it(`${name}: ${key} por ${label}`, async () => {
        failWith(error);
        const got = await seen(run);
        expect(got).toMatch(expected);
        // Solo el texto viejo, sin el código, ya no decide.
        failWith({ code: "P0001", message: DB_ERRORS[key].messages[0] });
        expect(await seen(run)).not.toBe(got);
        failWith(otherDbError);
        expect(await seen(run)).not.toBe(got);
      });
});

describe("ensayos (lib/rehearsal.ts)", () => {
  const codes: [DbErrorKey, string][] = [
    ["forbidden", "permiso"],
    ["alreadyInvited", "repetida"],
    ["notPending", "respondida"],
    ["onlyPending", "pendiente"],
    ["onlyAccepted", "soloaceptada"],
    ["meetingIsLive", "envivo"],
    ["meetingClosed", "cerrado"],
  ];
  for (const [key, code] of codes)
    for (const { label, error } of dbErrorVariants(key))
      it(`rehearsalErrorCode: ${key} por ${label} → ${code}`, () =>
        expect(rehearsalErrorCode(error)).toBe(code));
  it("rehearsalErrorCode: un error ajeno → error", () =>
    expect(rehearsalErrorCode(otherDbError)).toBe("error"));
  const texts: DbErrorKey[] = [
    "forbidden",
    "alreadyInvited",
    "notPending",
    "onlyPending",
    "onlyAccepted",
    "meetingIsLive",
    "meetingClosed",
    "versionConflict",
    "invalidTeam",
  ];
  for (const key of texts)
    for (const { label, error } of dbErrorVariants(key))
      it(`rehearsalError: ${key} por ${label}`, () =>
        expect(rehearsalError(error)).not.toBe(
          "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
        ));
  it("rehearsalError: un error ajeno no filtra el mensaje crudo", () =>
    expect(rehearsalError(otherDbError)).toBe(
      "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    ));
  for (const { label, error } of dbErrorVariants("forbidden"))
    it(`isForbidden por ${label}`, () => expect(isForbidden(error)).toBe(true));
  it("isForbidden: un error ajeno no lo es", () =>
    expect(isForbidden(otherDbError)).toBe(false));
});
