import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
import { withCode } from "./helpers/db-error-variants";
import {
  acceptOwnPersonSuggestion,
  addUnavailability,
  addUnavailabilityDays,
  justifyUnavailable,
  removeUnavailability,
} from "@/app/(interno)/disponibilidad/actions";
const person = "00000000-0000-4000-8000-000000000001",
  meeting = "00000000-0000-4000-8000-000000000002",
  row = "00000000-0000-4000-8000-000000000003";
const back = `/disponibilidad?persona=${person}`;
function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ data: row, error: null });
});
const none = { message: "" };
// Acta L1566: a mistake answers with the form's state, so what was typed stays.
it("validates before calling the database and answers without leaving the page", async () => {
  const result = await addUnavailability(
    none,
    form({
      personId: person,
      startsOn: "2029-12-09",
      endsOn: "2029-12-01",
      note: "Viaje",
    }),
  );
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).not.toHaveBeenCalled();
  expect(result.message).toMatch(/Revisá las fechas/);
});
it("adds a range for the person and returns to their page", async () => {
  await addUnavailability(
    none,
    form({
      personId: person,
      startsOn: "2029-12-09",
      endsOn: "",
      note: " Viaje ",
    }),
  );
  expect(m.rpc).toHaveBeenCalledWith("add_unavailability", {
    p_person: person,
    p_starts: "2029-12-09",
    p_ends: "2029-12-09",
    p_note: "Viaje",
  });
  expect(m.redirect).toHaveBeenLastCalledWith(
    expect.stringMatching(
      new RegExp(`^${back.replace(/[?]/g, "\\?")}&ok=agregado&t=\\d+$`),
    ),
  );
});
it.each([
  ["Invalid range", /Revisá las fechas/],
  ["Forbidden", /No tenés permiso/],
  ["anything else", /No se pudo guardar/],
])("maps database error %s to a message in the form", async (message, text) => {
  m.rpc.mockResolvedValue({ data: null, error: withCode(message) });
  const result = await addUnavailability(
    none,
    form({
      personId: person,
      startsOn: "2029-12-09",
      endsOn: "2029-12-09",
      note: "Viaje",
    }),
  );
  expect(result.message).toMatch(text);
  expect(m.redirect).not.toHaveBeenCalled();
});
it("saves each picked day with the same note, one by one", async () => {
  const f = new FormData();
  f.set("personId", person);
  f.set("note", " Viajo ");
  f.append("dates", "2029-12-21");
  f.append("dates", "2029-12-14");
  await addUnavailabilityDays(none, f);
  expect(m.rpc.mock.calls.map((c) => c[1])).toEqual([
    {
      p_person: person,
      p_starts: "2029-12-14",
      p_ends: "2029-12-14",
      p_note: "Viajo",
    },
    {
      p_person: person,
      p_starts: "2029-12-21",
      p_ends: "2029-12-21",
      p_note: "Viajo",
    },
  ]);
  expect(m.redirect).toHaveBeenLastCalledWith(
    expect.stringMatching(/&ok=agregado&t=\d+$/),
  );
});
it("refuses an empty or invalid pick before calling the database", async () => {
  const empty = new FormData();
  empty.set("personId", person);
  expect((await addUnavailabilityDays(none, empty)).message).toMatch(
    /Revisá las fechas/,
  );
  const bad = new FormData();
  bad.set("personId", person);
  bad.append("dates", "2029-02-30");
  expect((await addUnavailabilityDays(none, bad)).message).toMatch(
    /Revisá las fechas/,
  );
  expect(m.rpc).not.toHaveBeenCalled();
});
it("says how many days were saved when one fails, and keeps the form", async () => {
  m.rpc
    .mockResolvedValueOnce({ data: row, error: null })
    .mockResolvedValueOnce({
      data: null,
      error: { code: "42501", message: "Forbidden" },
    });
  const f = new FormData();
  f.set("personId", person);
  f.set("note", "");
  f.append("dates", "2029-12-14");
  f.append("dates", "2029-12-21");
  const result = await addUnavailabilityDays(none, f);
  expect(result.message).toMatch(/Se guardaron 1 de 2 días\. No tenés permiso/);
  expect(m.redirect).not.toHaveBeenCalled();
});
it("removes one range", async () => {
  await removeUnavailability(form({ id: row, personId: person }));
  expect(m.rpc).toHaveBeenCalledWith("remove_unavailability", { p_id: row });
  expect(m.redirect).toHaveBeenLastCalledWith(`${back}&ok=quitado`);
});
it("records a reason for the editor and reports the result instead of redirecting", async () => {
  m.rpc.mockResolvedValue({ data: null, error: null });
  expect(
    await justifyUnavailable(meeting, person, "  Única operadora  "),
  ).toEqual({ ok: true });
  expect(m.rpc).toHaveBeenCalledWith("justify_unavailable_assignment", {
    p_meeting: meeting,
    p_person: person,
    p_reason: "Única operadora",
  });
  expect(await justifyUnavailable(meeting, person, "x")).toEqual({
    ok: false,
    message: "Escribí un motivo de 3 a 300 caracteres.",
  });
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  expect(await justifyUnavailable(meeting, person, "Motivo válido")).toEqual({
    ok: false,
    message: "No tenés permiso para asignar a esta persona.",
  });
  expect(m.redirect).not.toHaveBeenCalled();
});

const me = "00000000-0000-4000-8000-0000000000aa";
const asAdmin = (admin: boolean) => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: me },
    client: { rpc: m.rpc },
  });
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: admin, error: null }
      : { data: null, error: null },
  );
};
it("links the admin's own account to the chosen person", async () => {
  const { linkOwnPerson } =
    await import("@/app/(interno)/disponibilidad/actions");
  asAdmin(true);
  await linkOwnPerson(form({ personId: person }));
  expect(m.rpc).toHaveBeenCalledWith("has_permission", {
    p_org: "org",
    p_permission: "administer",
    p_team: null,
  });
  expect(m.rpc).toHaveBeenCalledWith("link_member_person", {
    p_org: "org",
    p_user: me,
    p_person: person,
  });
  expect(m.redirect).toHaveBeenCalledWith("/disponibilidad?ok=vinculado");
});
it("never links when the caller is not an administrator", async () => {
  const { linkOwnPerson } =
    await import("@/app/(interno)/disponibilidad/actions");
  asAdmin(false);
  await linkOwnPerson(form({ personId: person }));
  expect(m.rpc).not.toHaveBeenCalledWith(
    "link_member_person",
    expect.anything(),
  );
  expect(m.redirect).toHaveBeenCalledWith("/disponibilidad?error=permiso");
});
it("rejects a missing or invalid person without touching the database", async () => {
  const { linkOwnPerson } =
    await import("@/app/(interno)/disponibilidad/actions");
  asAdmin(true);
  await linkOwnPerson(form({ personId: "" }));
  await linkOwnPerson(form({ personId: "../x" }));
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenNthCalledWith(1, "/disponibilidad?error=datos");
  expect(m.redirect).toHaveBeenNthCalledWith(2, "/disponibilidad?error=datos");
});
it("reports a failed link without claiming success", async () => {
  const { linkOwnPerson } =
    await import("@/app/(interno)/disponibilidad/actions");
  asAdmin(true);
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : { data: null, error: { message: "Invalid person" } },
  );
  await linkOwnPerson(form({ personId: person }));
  expect(m.redirect).toHaveBeenCalledWith("/disponibilidad?error=vincular");
  expect(m.redirect).not.toHaveBeenCalledWith("/disponibilidad?ok=vinculado");
});

it("accepts only the server-selected identity with no RPC arguments", async () => {
  m.rpc.mockResolvedValue({ data: { personId: person }, error: null });
  await acceptOwnPersonSuggestion();
  expect(m.rpc.mock.calls).toEqual([["accept_my_person_suggestion"]]);
  expect(m.redirect).toHaveBeenCalledWith("/disponibilidad?ok=vinculado");
  expect(m.revalidate).toHaveBeenCalledWith("/disponibilidad");
  expect(m.revalidate).toHaveBeenCalledWith("/inicio");
});
it("does not accept a suggestion without an approved session", async () => {
  m.access.mockResolvedValue({ state: "pending" });
  await acceptOwnPersonSuggestion();
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenCalledWith("/ingresar");
});
it("reports a stale or denied suggestion without success or revalidation", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "No suggestion" } });
  await acceptOwnPersonSuggestion();
  expect(m.redirect).toHaveBeenCalledWith("/disponibilidad?error=vincular");
  expect(m.revalidate).not.toHaveBeenCalled();
});

it("answers a date and stays in Avisos, with the outcome", async () => {
  const { respondAvailability } =
    await import("@/app/(interno)/disponibilidad/actions");
  const answer = () =>
    respondAvailability(
      form({ teamId: row, date: "2099-12-24", response: "can" }),
    );
  await answer();
  expect(m.redirect).toHaveBeenLastCalledWith(
    "/respuestas?tab=disponibilidad&ok=respuesta",
  );
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "CU111", message: "Not requested" },
  });
  await answer();
  expect(m.redirect).toHaveBeenCalledWith(
    "/respuestas?tab=disponibilidad&error=noconsultada",
  );
});
