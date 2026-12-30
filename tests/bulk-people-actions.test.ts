import { beforeEach, expect, it, vi } from "vitest";

const rpc = vi.fn();
const access = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/action-guards", () => ({
  requireApprovedAccess: () => access(),
  settle: (promise: PromiseLike<unknown>, fallback: unknown) =>
    Promise.resolve(promise).catch(() => fallback),
}));

import {
  createPeople,
  addExistingPerson as addExisting,
} from "@/app/(interno)/personas/cargar/actions";

const uuid = (n: number) => `90000000-0000-4000-8000-00000000000${n}`;
const person = (n: number) => ({
  requestId: uuid(n),
  firstName: "Persona",
  lastName: `Número${n}`,
});

beforeEach(() => {
  rpc.mockReset();
  access.mockResolvedValue({ orgId: uuid(0), client: { rpc } });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("answers row by row, by request id", async () => {
  rpc
    .mockResolvedValueOnce({ data: uuid(9), error: null })
    .mockResolvedValueOnce({ data: null, error: { code: "23503" } })
    .mockResolvedValueOnce({
      data: null,
      error: { code: "CU003", message: "Retry input changed" },
    })
    .mockRejectedValueOnce(new Error("network"));
  const result = await createPeople({
    teamId: null,
    roleIds: [],
    people: [person(1), person(2), person(3), person(4)],
  });
  expect(result.results).toEqual([
    { requestId: uuid(1), status: "saved", personId: uuid(9) },
    { requestId: uuid(2), status: "failed" },
    { requestId: uuid(3), status: "changed" },
    { requestId: uuid(4), status: "failed" },
  ]);
  expect(rpc.mock.calls[0]![0]).toBe("create_directory_person");
  expect(rpc.mock.calls[0]![1]).toMatchObject({ p_request: uuid(1) });
});

it("confirms nothing without a session", async () => {
  access.mockResolvedValue(null);
  const result = await createPeople({
    teamId: null,
    roleIds: [],
    people: [person(1)],
  });
  expect(result.results).toEqual([]);
  expect(result.message).toBe(
    "Tu sesión venció. Ingresá de nuevo. Tus datos siguen acá.",
  );
  expect(rpc).not.toHaveBeenCalled();
});

it("adds an existing person to the team without creating anyone", async () => {
  rpc.mockResolvedValue({ data: null, error: null });
  const input = { teamId: uuid(5), personId: uuid(6) };
  expect(await addExisting(input)).toEqual({ ok: true, already: false });
  expect(rpc.mock.calls).toEqual([
    [
      "add_team_members",
      { p_org: uuid(0), p_team: uuid(5), p_people: [uuid(6)] },
    ],
  ]);
  rpc.mockResolvedValue({ data: null, error: { code: "23505" } });
  expect(await addExisting(input)).toEqual({ ok: true, already: true });
  rpc.mockResolvedValue({ data: null, error: { code: "P0001" } });
  expect(await addExisting(input)).toEqual({ ok: false, already: false });
  expect(await addExisting({ teamId: "x", personId: uuid(6) })).toEqual({
    ok: false,
    already: false,
  });
});

it("stores the email as the person's contact and invites nobody", async () => {
  rpc.mockResolvedValue({ data: uuid(9), error: null });
  await createPeople({
    teamId: null,
    roleIds: [],
    people: [{ ...person(1), email: " ana@ejemplo.com " }, person(2)],
  });
  expect(rpc.mock.calls.map((c) => c[0])).toEqual([
    "create_directory_person",
    "create_directory_person",
  ]);
  expect(rpc.mock.calls.map((c) => c[1].p_data)).toMatchObject([
    { email: "ana@ejemplo.com", access: null },
    { email: null, access: null },
  ]);
});
