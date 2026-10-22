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
import {
  addUnavailability,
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
it("validates before calling the database", async () => {
  await addUnavailability(
    form({
      personId: person,
      startsOn: "2029-12-09",
      endsOn: "2029-12-01",
      note: "",
    }),
  );
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenCalledWith(`${back}&error=rango`);
});
it("adds a range for the person and returns to their page", async () => {
  await addUnavailability(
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
  expect(m.redirect).toHaveBeenLastCalledWith(`${back}&ok=agregado`);
});
it.each([
  ["Invalid range", "rango"],
  ["Forbidden", "permiso"],
  ["anything else", "guardar"],
])("maps database error %s", async (message, code) => {
  m.rpc.mockResolvedValue({ data: null, error: { message } });
  await addUnavailability(
    form({
      personId: person,
      startsOn: "2029-12-09",
      endsOn: "2029-12-09",
      note: "",
    }),
  );
  expect(m.redirect).toHaveBeenLastCalledWith(`${back}&error=${code}`);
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
  m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  expect(await justifyUnavailable(meeting, person, "Motivo válido")).toEqual({
    ok: false,
    message: "No tenés permiso para asignar a esta persona.",
  });
  expect(m.redirect).not.toHaveBeenCalled();
});
