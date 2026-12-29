// Cierre de la serie de códigos de error: los sitios que habían quedado sin
// test propio (accesos, responsables, invitaciones, ficha de la persona, alta
// masiva, ensayos y reuniones base). Falla solo la RPC objetivo; las demás
// contestan que sí.
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
import { approveDirectoryRequest } from "@/app/(interno)/administracion/inline-actions";
import { respondResponsible } from "@/app/(interno)/responsible-proposal-actions";
import { removePersonFromTeam } from "@/app/(interno)/personas/[id]/actions";
import { removeTeamMember } from "@/app/(interno)/personas/actions";
import { inviteProgramAccess } from "@/app/(interno)/personas/invitaciones-actions";
import { addTeamPerson } from "@/app/(interno)/mi-area/invitaciones-actions";
import { consultFormation } from "@/app/(interno)/mi-area/equipo/actions";
import { createPeople } from "@/app/(interno)/personas/cargar/actions";
import { createTeamRehearsal } from "@/lib/rehearsal-actions";
import type { DbErrorKey } from "@/lib/db-errors";
import { dbErrorVariants, otherDbError } from "./helpers/db-error-variants";

const u = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [team, person, request, proposal, row, userId] = [1, 2, 3, 4, 5, 6].map(
  u,
);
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
// Solo falla `target`; el resto contesta «sí» (permisos, lecturas).
const failOnly = (target: string, error: unknown) =>
  m.rpc.mockImplementation(async (name: string) =>
    name === target ? { data: null, error } : { data: true, error: null },
  );
const chain: Record<string, unknown> = {};
for (const k of [
  "select",
  "eq",
  "neq",
  "in",
  "is",
  "order",
  "limit",
  "gte",
  "lte",
])
  chain[k] = () => chain;
chain.maybeSingle = async () => ({ data: { person_id: person }, error: null });
chain.then = (done: (v: unknown) => unknown) =>
  Promise.resolve({ data: [], error: null }).then(done);

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: u(9),
    user: { id: userId },
    client: { rpc: m.rpc, from: () => chain },
  });
});

type Case = [string, string, DbErrorKey, () => Promise<unknown>, RegExp];
const cases: Case[] = [
  [
    "approveDirectoryRequest",
    "approve_directory_access",
    "legacyAccessRequest",
    () =>
      approveDirectoryRequest({ message: "" }, form({ requestId: request })),
    /Solicitud antigua/,
  ],
  [
    "approveDirectoryRequest",
    "approve_directory_access",
    "accessAlreadyDefined",
    () =>
      approveDirectoryRequest({ message: "" }, form({ requestId: request })),
    /ya tiene accesos definidos/,
  ],
  [
    "respondResponsible",
    "respond_team_responsible",
    "tooManyResponsibles",
    () => respondResponsible(form({ proposal, accept: "si" })),
    /limite/,
  ],
  [
    "removePersonFromTeam",
    "remove_team_member",
    "responsible",
    () =>
      removePersonFromTeam(
        form({ personId: person, teamId: team, confirmed: "1" }),
      ),
    /error=responsable/,
  ],
  [
    "removeTeamMember",
    "remove_team_member",
    "responsible",
    () => removeTeamMember(form({ id: row, teamId: team, confirmed: "1" })),
    /responsable/,
  ],
  [
    "inviteProgramAccess",
    "invite_person_access",
    "invitationInProgress",
    () =>
      inviteProgramAccess(
        { message: "" },
        form({
          person,
          email: "ana@ejemplo.invalid",
          access: `collaborator:${team}`,
        }),
      ),
    /invitación en curso/,
  ],
  [
    "addTeamPerson",
    "create_team_person",
    "duplicate",
    () =>
      addTeamPerson({
        team,
        firstName: "Ana",
        lastName: "Ficticia",
        email: null,
        roles: [],
      }),
    /duplicate/,
  ],
  [
    "createTeamRehearsal",
    "create_team_rehearsal",
    "forbidden",
    () =>
      createTeamRehearsal(
        { message: "" } as never,
        form({
          teamId: team,
          ack: "yes",
          title: "Ensayo",
          date: "2029-11-04",
          startLocalTime: "19:00",
        }),
      ),
    /Solo el Responsable de un equipo/,
  ],
  [
    "consultFormation",
    "request_availability_from_formation",
    "invalidDates",
    () =>
      consultFormation(
        form({ teamId: team, formation: row, dates: "2029-12-09" }),
      ),
    /error=fechas/,
  ],
  [
    "consultFormation",
    "request_availability_from_formation",
    "emptyFormation",
    () =>
      consultFormation(
        form({ teamId: team, formation: row, dates: "2029-12-09" }),
      ),
    /error=vacia/,
  ],
  [
    "consultFormation",
    "request_availability_from_formation",
    "nobodyToAsk",
    () =>
      consultFormation(
        form({ teamId: team, formation: row, dates: "2029-12-09" }),
      ),
    /error=nadie/,
  ],
  [
    "createPeople",
    "create_directory_person",
    "retryInputChanged",
    () =>
      createPeople({
        teamId: team,
        roleIds: [],
        people: [
          { requestId: request, firstName: "Ana", lastName: "Ficticia" },
        ],
      }),
    /changed/,
  ],
];

describe("sitios que no tenían test propio", () => {
  for (const [name, rpc, key, run, expected] of cases)
    for (const { label, error } of dbErrorVariants(key))
      it(`${name}: ${key} por ${label}`, async () => {
        failOnly(rpc, error);
        const got = await seen(run);
        expect(got).toMatch(expected);
        failOnly(rpc, { code: "P0001", message: "otro texto" });
        expect(await seen(run)).not.toBe(got);
        failOnly(rpc, otherDbError);
        expect(await seen(run)).not.toBe(got);
      });
});
