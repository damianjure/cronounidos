import { it, expect, vi, beforeEach } from "vitest";
const { access } = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "Mozilla/5.0 (iPhone)" }),
}));
import { withCode } from "./helpers/db-error-variants";
import {
  controlLive,
  handOverLive,
  operateLive,
  readLive,
  readLiveCandidates,
  readSubstituteCandidates,
} from "@/lib/live-actions";

const meetingId = "11111111-1111-4111-8111-111111111111";
const command = {
  meetingId,
  version: 3,
  requestId: "22222222-2222-4222-8222-222222222222",
  command: "next",
};
let rpc: ReturnType<typeof vi.fn>;
beforeEach(() => {
  rpc = vi.fn();
  access.mockResolvedValue({
    state: "approved",
    orgId: "org-1",
    client: { rpc },
  });
});
const stored = () =>
  rpc.mock.calls
    .filter(([fn]) => fn === "record_diagnostic_event")
    .map(([, a]) => a);

it("records why a live transition failed, keeping the user message", async () => {
  rpc.mockImplementation(async (fn: string) =>
    fn === "transition_live"
      ? { error: { code: "CU201", message: "Another operator has control" } }
      : { error: null },
  );
  const result = await operateLive(command);
  expect(result).toMatchObject({ ok: false, denied: false });
  expect(result.ok || result.message).toContain(
    "Otra persona tiene el control",
  );
  expect(stored()).toEqual([
    expect.objectContaining({
      p_org: "org-1",
      p_event: "live_action_error",
      p_area: "transition",
      p_name: "another_controller",
      p_meeting: meetingId,
      p_device: "ios",
    }),
  ]);
});

it("gives start and close their own message when the person cannot lead the live", async () => {
  rpc.mockImplementation(async (fn: string) =>
    fn === "transition_live"
      ? {
          error: {
            code: "CU217",
            message:
              "Only the Responsable or Admin can start or close the meeting",
          },
        }
      : { error: null },
  );
  const result = await operateLive(command);
  expect(result).toMatchObject({ ok: false, denied: false });
  expect(result.ok || result.message).toContain("Coordinador de reunión");
  expect(stored()).toEqual([expect.objectContaining({ p_name: "lead_only" })]);
});

it("uses the shared denial reason for a Forbidden live transition", async () => {
  rpc.mockImplementation(async (fn: string) =>
    fn === "transition_live"
      ? { error: { code: "42501", message: "Forbidden" } }
      : { error: null },
  );
  expect(await operateLive(command)).toMatchObject({
    ok: false,
    denied: true,
    message: "No tenés permiso para operar esta reunión.",
  });
});

it("keeps a technical transition failure distinct from access denial", async () => {
  rpc.mockImplementation(async (fn: string) =>
    fn === "transition_live"
      ? { error: { message: "database unavailable" } }
      : { error: null },
  );
  expect(await operateLive(command)).toMatchObject({
    ok: false,
    denied: false,
    message: "No se pudo avanzar. Probá de nuevo.",
  });
});

it.each([
  ["start", "No se pudo iniciar. Probá de nuevo."],
  ["next_part", "No se pudo avanzar. Probá de nuevo."],
  ["previous", "No se pudo volver atrás. Probá de nuevo."],
  ["finish_block", "No se pudo finalizar la actividad. Probá de nuevo."],
  ["close", "No se pudo cerrar la reunión. Probá de nuevo."],
])("a failed «%s» says what failed and what to do", async (name, message) => {
  rpc.mockImplementation(async (fn: string) =>
    fn === "transition_live"
      ? { error: { message: "database unavailable" } }
      : { error: null },
  );
  expect(await operateLive({ ...command, command: name })).toMatchObject({
    ok: false,
    message,
  });
});

it("records control failures by kind", async () => {
  rpc.mockImplementation(async (fn: string) =>
    fn === "release_live_control"
      ? { error: { code: "CU202", message: "Not the controller" } }
      : { error: null },
  );
  expect(await controlLive(meetingId, "release")).toEqual({
    ok: false,
    message: "Ya no tenés el control del vivo.",
  });
  expect(stored()).toEqual([
    expect.objectContaining({ p_area: "control", p_name: "not_controller" }),
  ]);
});

it("does not record anything when the command succeeds", async () => {
  rpc.mockResolvedValue({ error: null });
  await controlLive(meetingId, "take");
  expect(stored()).toEqual([]);
});

// One case per cause a live read can fail for. «Other organization» and
// «meeting does not exist» are indistinguishable on purpose: get_live_snapshot
// answers Forbidden for both, so a person cannot probe other organizations.
it.each([
  [
    "a lost connection",
    "TypeError: fetch failed",
    { denied: false, message: "Sin conexión. Revisá tu internet." },
  ],
  [
    "a missing permission",
    "Forbidden",
    { denied: true, message: "No tenés permiso para operar esta reunión." },
  ],
  [
    "a meeting of another organization or that does not exist",
    "Forbidden",
    { denied: true, message: "No tenés permiso para operar esta reunión." },
  ],
])(
  "reads a live meeting that fails because of %s",
  async (_cause, error, expected) => {
    rpc.mockImplementation(async () => ({
      data: null,
      error: withCode(error),
    }));
    expect(await readLive(meetingId)).toMatchObject({ ok: false, ...expected });
  },
);

// Etapa 10: toma con comparación del instante visto.
it("take without a seen instant keeps calling take_live_control as before", async () => {
  rpc.mockResolvedValue({ error: null });
  expect(await controlLive(meetingId, "take")).toEqual({ ok: true });
  expect(rpc).toHaveBeenCalledWith("take_live_control", {
    p_meeting: meetingId,
  });
});

it("take with a seen instant compares through claim_live_control", async () => {
  const seen = "2029-10-01T13:00:00.000Z";
  rpc.mockResolvedValue({ data: { ok: true }, error: null });
  expect(await controlLive(meetingId, "take", seen)).toEqual({ ok: true });
  expect(rpc).toHaveBeenCalledWith("claim_live_control", {
    p_meeting: meetingId,
    p_seen_taken_at: seen,
  });
});

it("reports that someone else took control first, without a generic failure", async () => {
  rpc.mockResolvedValue({
    data: { ok: false, reason: "already_taken" },
    error: null,
  });
  expect(
    await controlLive(meetingId, "take", "2029-10-01T13:00:00.000Z"),
  ).toEqual({
    ok: false,
    alreadyTaken: true,
    message: "Otra persona ya tomó el control.",
  });
});

it("tells a person whose access does not allow taking to wait for a handover", async () => {
  rpc.mockImplementation(async (fn: string) =>
    fn === "claim_live_control"
      ? { data: null, error: { code: "42501", message: "Forbidden" } }
      : { error: null },
  );
  expect(
    await controlLive(meetingId, "take", "2029-10-01T13:00:00.000Z"),
  ).toEqual({
    ok: false,
    message: "Tu acceso no permite tomar el control: esperá a que te lo cedan.",
  });
});

// VIVO-10: accepting an offer must say WHY it failed (not always «revisá tu
// conexión»), and an unreadable snapshot must not throw after the server has
// already committed the transition.
it("accepting an offer explains «Confirmation required» instead of blaming the connection", async () => {
  rpc.mockImplementation(async (fn: string) =>
    fn === "accept_live_offer"
      ? { error: { code: "CU214", message: "Confirmation required" } }
      : { error: null },
  );
  const result = await controlLive(meetingId, "accept");
  expect(result.ok).toBe(false);
  expect(result.ok || result.message).toContain("confirmado");
  expect(result.ok || result.message).not.toContain("conexión");
});

it("a transition whose snapshot cannot be read reports it instead of throwing", async () => {
  rpc.mockImplementation(async (fn: string) =>
    fn === "transition_live"
      ? { data: { not: "a snapshot" }, error: null }
      : { error: null },
  );
  const result = await operateLive(command);
  expect(result.ok).toBe(false);
  expect(result.ok || result.message).toMatch(/sincroniz/i);
});

it("reading an unreadable snapshot reports it instead of throwing", async () => {
  rpc.mockImplementation(async (fn: string) =>
    fn === "get_live_snapshot"
      ? { data: { not: "a snapshot" }, error: null }
      : { error: null },
  );
  const result = await readLive(meetingId);
  expect(result.ok).toBe(false);
});

const person = {
  userId: "33333333-3333-4333-8333-333333333333",
  name: "Ana",
  detail: "Programa",
};
it("VIVO-1: el selector de suplente pide su propia lista, con la regla del servidor", async () => {
  rpc.mockImplementation(async (fn: string) =>
    fn === "live_substitute_candidates"
      ? { data: [person], error: null }
      : { data: null, error: { message: "otra lista" } },
  );
  expect(await readSubstituteCandidates(meetingId)).toEqual({
    ok: true,
    candidates: [person],
  });
  expect(rpc).toHaveBeenCalledWith("live_substitute_candidates", {
    p_meeting: meetingId,
  });
});
it("VIVO-1/3: un Forbidden o una caída se dicen, no se vuelven una lista vacía", async () => {
  rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  for (const read of [readSubstituteCandidates, readLiveCandidates]) {
    const result = await read(meetingId);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.message).toMatch(/permiso|conexión/i);
  }
});

it("ceder con la base en Forbidden explica quién puede ceder, no un error genérico (VIVO-3)", async () => {
  rpc.mockImplementation(async (fn: string) =>
    fn === "hand_over_live_control"
      ? { error: { code: "42501", message: "Forbidden" } }
      : { error: null },
  );
  const result = await handOverLive(
    meetingId,
    "33333333-3333-4333-8333-333333333333",
  );
  expect(result).toEqual({
    ok: false,
    message: expect.stringContaining("Admin o el Coordinador de reunión"),
  });
});
it("tomar el control con la base en Forbidden o sin confirmar muestra el motivo (VIVO-15)", async () => {
  for (const [dbMessage, expected] of [
    ["Forbidden", /acceso/i],
    ["Confirmation required to take control", /confirmado/i],
  ] as const) {
    rpc.mockImplementation(async (fn: string) =>
      fn === "take_live_control"
        ? { error: withCode(dbMessage) }
        : { error: null },
    );
    const result = await controlLive(meetingId, "take");
    expect(result.ok).toBe(false);
    expect(result.ok || result.message).toMatch(expected);
  }
});
