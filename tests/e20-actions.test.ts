import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
import { sendObservation } from "@/app/(interno)/cronograma/[id]/observacion/actions";
import { setParticipation } from "@/app/(interno)/cronograma/[id]/participacion/actions";
const meeting = "11111111-1111-4111-8111-111111111111";
const team = "22222222-2222-4222-8222-222222222222";
const person = "33333333-3333-4333-8333-333333333333";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ error: null });
});

// V2 E20 T1: «Enviar una observación», sin ida y vuelta.
it("envía la observación de la reunión o de una actividad", async () => {
  await expect(
    sendObservation(
      form({
        meetingId: meeting,
        body: "  Falta un micrófono ",
        block: "Alabanza",
      }),
    ),
  ).rejects.toThrow(`/cronograma/${meeting}/observacion?ok=1`);
  expect(m.rpc).toHaveBeenCalledWith("send_meeting_observation", {
    p_meeting: meeting,
    p_block_key: "Alabanza",
    p_body: "Falta un micrófono",
  });
});
it("rechaza texto vacío o demasiado largo sin llamar a la base, y traduce permisos", async () => {
  for (const body of ["", " ", "x".repeat(501)])
    await expect(
      sendObservation(form({ meetingId: meeting, body })),
    ).rejects.toThrow("error=datos");
  expect(m.rpc).not.toHaveBeenCalled();
  m.rpc.mockResolvedValue({ error: { message: "Use the editor" } });
  await expect(
    sendObservation(form({ meetingId: meeting, body: "x" })),
  ).rejects.toThrow("error=editor");
  m.rpc.mockResolvedValue({ error: { message: "Forbidden" } });
  await expect(
    sendObservation(form({ meetingId: meeting, body: "x" })),
  ).rejects.toThrow("error=permiso");
});

// V2 E20 T3: registro de participación.
it("registra la participación con nota opcional", async () => {
  await expect(
    setParticipation(
      form({
        meetingId: meeting,
        teamId: team,
        personId: person,
        state: "partial",
        note: " Se retiró ",
      }),
    ),
  ).rejects.toThrow(`/cronograma/${meeting}/participacion?ok=1`);
  expect(m.rpc).toHaveBeenCalledWith("set_participation", {
    p_meeting: meeting,
    p_team: team,
    p_person: person,
    p_state: "partial",
    p_note: "Se retiró",
  });
});
it("solo acepta los tres estados", async () => {
  await expect(
    setParticipation(
      form({
        meetingId: meeting,
        teamId: team,
        personId: person,
        state: "otro",
      }),
    ),
  ).rejects.toThrow("error=datos");
  expect(m.rpc).not.toHaveBeenCalled();
});
