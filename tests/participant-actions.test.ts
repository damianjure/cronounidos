import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: mocks.access }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.refresh }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
import { withCode } from "./helpers/db-error-variants";
import {
  addParticipant,
  confirmParticipant,
  removeParticipant,
} from "@/lib/participant-actions";

const meetingId = "11111111-1111-4111-8111-111111111111";
const participantId = "22222222-2222-4222-8222-222222222222";
function form(version: string | null = "3") {
  const f = new FormData();
  f.set("meetingId", meetingId);
  f.set("participantId", participantId);
  f.set("status", "confirmed");
  if (version !== null) f.set("expectedVersion", version);
  return f;
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: mocks.rpc },
  });
  mocks.rpc.mockResolvedValue({ error: null });
});
it("sends the rendered version rather than re-reading and accepting a stale screen", async () => {
  await expect(confirmParticipant(form())).rejects.toThrow(`?ok=1`);
  expect(mocks.rpc).toHaveBeenCalledWith("confirm_participant", {
    p_participant: participantId,
    p_status: "confirmed",
    p_note: null,
    p_expected_version: 3,
  });
});
it("requires the rendered version to remove a participant", async () => {
  await expect(removeParticipant(form())).rejects.toThrow(`?ok=1`);
  expect(mocks.rpc).toHaveBeenCalledWith("remove_block_participant", {
    p_participant: participantId,
    p_expected_version: 3,
  });
});
it.each([null, "0", "bad"])(
  "does not mutate without a valid version (%s)",
  async (version) => {
    await expect(confirmParticipant(form(version))).rejects.toThrow(
      "?error=datos",
    );
    await expect(removeParticipant(form(version))).rejects.toThrow(
      "?error=datos",
    );
    expect(mocks.rpc).not.toHaveBeenCalled();
  },
);
it.each([
  ["Participant version conflict", "conflicto"],
  ["Meeting closed", "cerrada"],
])("does not report success for %s", async (message, code) => {
  mocks.rpc.mockResolvedValue({ error: withCode(message) });
  await expect(confirmParticipant(form())).rejects.toThrow(`?error=${code}`);
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it("participant: el 23505 nativo (unique) alcanza para decir «repetido», aunque el texto sea otro", async () => {
  mocks.rpc.mockResolvedValue({
    error: { code: "23505", message: "texto que no dice nada" },
  });
  await expect(confirmParticipant(form())).rejects.toThrow("?error=repetido");
});

it("participant: el texto «duplicate key» sin código ya no decide", async () => {
  mocks.rpc.mockResolvedValue({
    error: { message: "duplicate key value violates unique constraint" },
  });
  await expect(confirmParticipant(form())).rejects.toThrow("?error=guardar");
});

it("participant: el código CU101 alcanza para reconocer la ausencia, aunque el texto sea otro", async () => {
  mocks.rpc.mockResolvedValue({ error: { code: "CU101", message: "otro" } });
  await expect(confirmParticipant(form())).rejects.toThrow(
    "?error=disponibilidad",
  );
});

it("records an explicitly supplied availability reason before adding", async () => {
  const f = form();
  f.set("blockKey", "33333333-3333-4333-8333-333333333333");
  f.set("personId", participantId);
  f.set("function", "Oración");
  f.set("unavailableReason", "Excepción acordada");
  await expect(addParticipant(f)).rejects.toThrow("?ok=1");
  expect(mocks.rpc).toHaveBeenNthCalledWith(
    1,
    "justify_unavailable_assignment",
    {
      p_meeting: meetingId,
      p_person: participantId,
      p_reason: "Excepción acordada",
    },
  );
  expect(mocks.rpc).toHaveBeenNthCalledWith(
    2,
    "add_block_participant",
    expect.objectContaining({ p_person: participantId }),
  );
});

it.each(["", "../../x", "not-a-uuid", "//evil.example"])(
  "never builds a redirect path from an invalid meeting id (%j)",
  async (bad) => {
    const f = form();
    f.set("meetingId", bad);
    await expect(confirmParticipant(f)).rejects.toThrow(
      "/cronograma?error=datos",
    );
    expect(mocks.rpc).not.toHaveBeenCalled();
  },
);
