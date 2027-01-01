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
  adjustPosition,
  configurePosition,
  justifyConflict,
  releasePosition,
  replaceBlockPerson,
  staffPosition,
} from "@/lib/staffing-actions";
const meeting = "00000000-0000-4000-8000-000000000001",
  position = "00000000-0000-4000-8000-000000000002";
const back = `/cronograma/${meeting}/personas`;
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
  m.rpc.mockResolvedValue({ data: null, error: null });
});
const none = { message: "" };
// Invalid input returns to the page with a readable code instead of throwing:
// a thrown message never reaches the browser in production.
// The three forms with free text answer with their own state instead (acta
// L1566), so the reason the person typed is still in the form.
it("answers in the form when the exception reason is too short once trimmed", async () => {
  const result = await justifyConflict(
    none,
    form({
      meetingId: meeting,
      fingerprint: "a".repeat(32),
      reason: "ok        ",
    }),
  );
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).not.toHaveBeenCalled();
  expect(result.message).toMatch(/de 10 a 2000 caracteres/);
});
it("returns to the page when a priority change is not confirmed", async () => {
  await expect(
    adjustPosition(form({ meetingId: meeting, version: "1" })),
  ).resolves.toBeUndefined();
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenCalledWith(`${back}?error=confirmar`);
});
it("answers in the form when a replacement is not confirmed", async () => {
  const result = await replaceBlockPerson(
    none,
    form({ meetingId: meeting, version: "1" }),
  );
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).not.toHaveBeenCalled();
  expect(result.message).toMatch(/casilla de confirmación/);
});
it("returns to the page when position data is invalid", async () => {
  await expect(
    configurePosition(form({ meetingId: meeting })),
  ).resolves.toBeUndefined();
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).toHaveBeenCalledWith(`${back}?error=datos`);
});
it("answers in the form when assignment data is invalid", async () => {
  const result = await staffPosition(none, form({ meetingId: meeting }));
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect).not.toHaveBeenCalled();
  expect(result.message).toMatch(/Faltan datos/);
});
// The reason for an unavailable person is what gets lost when the answer is a
// redirect: every failure of these forms stays in the form.
const person = "00000000-0000-4000-8000-000000000003";
const staff = (over: Record<string, string> = {}) =>
  form({
    meetingId: meeting,
    version: "1",
    positionId: position,
    personId: person,
    expected: "",
    status: "",
    respondedAt: "",
    ack: "yes",
    unavailableReason: "Única operadora disponible",
    ...over,
  });
it.each([
  ["Person unavailable", /No está disponible ese día/],
  ["Version conflict", /La reunión cambió/],
  ["anything else", /No se guardó\. Reintentá/],
])("staffing: database error %s stays in the form", async (message, text) => {
  m.rpc.mockResolvedValue({ data: null, error: withCode(message) });
  const result = await staffPosition(none, staff({ unavailableReason: "" }));
  expect(result.message).toMatch(text);
  expect(m.redirect).not.toHaveBeenCalled();
});
it("staffing: el código CU101 alcanza, aunque el texto del error sea otro", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "CU101", message: "texto reescrito" },
  });
  const result = await staffPosition(none, staff({ unavailableReason: "" }));
  expect(result.message).toMatch(/No está disponible ese día/);
});
it("staffing: a reason outside 3 to 300 characters stays in the form", async () => {
  const result = await staffPosition(none, staff({ unavailableReason: "no" }));
  expect(result.message).toMatch(/entre 3 y 300/);
  expect(m.redirect).not.toHaveBeenCalled();
});
it("staffing: sends the reason and the guarded assignment together", async () => {
  await staffPosition(none, staff());
  expect(m.rpc.mock.calls.map(([name]) => name)).toEqual([
    "staff_meeting_position_with_reason",
    "get_staffing_conflicts",
  ]);
  expect(m.rpc).toHaveBeenCalledWith("staff_meeting_position_with_reason", {
    p_position: position,
    p_version: 1,
    p_person: person,
    p_expected: null,
    p_status: null,
    p_responded_at: null,
    p_reason: "Única operadora disponible",
  });
  expect(m.redirect).toHaveBeenCalledWith(`${back}?ok=1`);
});
it("staffing: a rejected assignment has no separate justification call", async () => {
  m.rpc.mockResolvedValueOnce({
    data: null,
    error: { code: "CU102", message: "Staffing conflict" },
  });
  const result = await staffPosition(none, staff());
  expect(m.rpc.mock.calls.map(([name]) => name)).toEqual([
    "staff_meeting_position_with_reason",
    "get_meeting_staffing",
  ]);
  expect(result.message).toMatch(/La reunión cambió/);
});
it("falls back to the schedule when the meeting id itself is invalid", async () => {
  await configurePosition(form({ meetingId: "../x" }));
  expect(m.redirect).toHaveBeenCalledWith("/cronograma");
});
it("keeps mapping database errors to codes after a valid request", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "CU001", message: "Version conflict" },
  });
  await adjustPosition(
    form({
      meetingId: meeting,
      positionId: position,
      version: "1",
      priority: "required",
      operation: "priority",
      ack: "yes",
    }),
  );
  expect(m.rpc).toHaveBeenCalledWith("adjust_meeting_position", {
    p_position: position,
    p_version: 1,
    p_priority: "required",
    p_remove: false,
  });
  expect(m.redirect).toHaveBeenCalledWith(`${back}?error=conflicto`);
});

it("assigning with a note saves it on the new assignment; without a note nothing else is called", async () => {
  const successor = "00000000-0000-4000-8000-0000000000aa";
  const base = {
    meetingId: meeting,
    version: "1",
    positionId: position,
    personId: "00000000-0000-4000-8000-000000000003",
    expected: "",
    status: "",
    respondedAt: "",
    ack: "yes",
  };
  m.rpc.mockResolvedValue({ data: successor, error: null });
  await staffPosition(none, form({ ...base })).catch(() => {});
  expect(m.rpc.mock.calls.map((c) => c[0])).toEqual([
    "staff_meeting_position",
    "get_staffing_conflicts",
  ]);
  m.rpc.mockClear();
  await staffPosition(
    none,
    form({ ...base, note: "  Llegá a las 9:30 " }),
  ).catch(() => {});
  expect(m.rpc).toHaveBeenCalledWith("set_assignment_note", {
    p_assignment: successor,
    p_note: "Llegá a las 9:30",
  });
});

const overlap = (over: Record<string, unknown> = {}) => ({
  fingerprint: "a".repeat(32),
  personId: person,
  personName: "Ana Ficticia",
  startsAt: "2026-12-20T13:00:00+00:00",
  endsAt: "2026-12-20T14:00:00+00:00",
  description: "Puesto de reunión / Puesto de reunión",
  canExcept: true,
  justification: null,
  otherMeeting: {
    title: "Jóvenes",
    startsAt: "2026-12-20T13:00:00+00:00",
  },
  ...over,
});
it.each([
  ["in another meeting", {}, `${back}?ok=cruce&persona=${person}`],
  ["only inside this meeting", { otherMeeting: null }, `${back}?ok=1`],
  ["already excepted", { justification: "Motivo ficticio" }, `${back}?ok=1`],
  ["someone else", { personId: position }, `${back}?ok=1`],
])("after assigning, an overlap %s decides the notice", async (_, over, to) => {
  m.rpc.mockImplementation(async (name: string) => ({
    data: name === "get_staffing_conflicts" ? [overlap(over)] : null,
    error: null,
  }));
  await staffPosition(none, staff({ unavailableReason: "" }));
  expect(m.redirect).toHaveBeenCalledWith(to);
});
it("a failed overlap read never hides that the assignment was saved", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_staffing_conflicts"
      ? { data: null, error: { code: "42501", message: "Forbidden" } }
      : { data: null, error: null },
  );
  await staffPosition(none, staff({ unavailableReason: "" }));
  expect(m.redirect).toHaveBeenCalledWith(`${back}?ok=1`);
});

// Somebody else saved first: without reading the page again the form kept the
// old version and every retry failed the same way.
const conflict = withCode("Staffing conflict");
const staffingWith = (holder: string | null) => ({
  meetingId: meeting,
  title: "Culto",
  version: 2,
  closed: false,
  teams: [
    {
      id: "00000000-0000-4000-8000-0000000000b1",
      name: "Sonido",
      configure: false,
      roles: [],
      people: [],
      positions: [
        {
          id: position,
          role: "FOH",
          roleId: "00000000-0000-4000-8000-0000000000b2",
          priority: "required",
          index: 1,
          history: [],
          assignment: holder && {
            id: holder,
            personId: person,
            personName: "Ana Ficticia",
            status: "pending",
            respondedAt: null,
          },
        },
      ],
    },
  ],
});
it("a conflict refreshes the page and stays in the form while the post is the same", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_meeting_staffing"
      ? { data: staffingWith(null), error: null }
      : { data: null, error: conflict },
  );
  const result = await staffPosition(none, staff({ unavailableReason: "" }));
  expect(result.message).toMatch(/La reunión cambió/);
  expect(m.revalidate).toHaveBeenCalledWith("/mi-area");
  expect(m.revalidate).toHaveBeenCalledWith(back);
  expect(m.redirect).not.toHaveBeenCalled();
});
it("a conflict on a post somebody already filled says so on the page", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_meeting_staffing"
      ? {
          data: staffingWith("00000000-0000-4000-8000-0000000000c1"),
          error: null,
        }
      : { data: null, error: conflict },
  );
  await staffPosition(none, staff({ unavailableReason: "" }));
  expect(m.redirect).toHaveBeenCalledWith(`${back}?error=conflicto`);
});
it("another refusal does not refresh the page", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: withCode("Person unavailable"),
  });
  await staffPosition(none, staff({ unavailableReason: "" }));
  expect(m.revalidate).not.toHaveBeenCalled();
});
it("replacing who does an activity says it stays in the draft", async () => {
  await replaceBlockPerson(
    none,
    form({
      meetingId: meeting,
      assignmentId: position,
      personId: person,
      version: "1",
      ack: "yes",
    }),
  );
  expect(m.redirect).toHaveBeenCalledWith(`${back}?ok=borrador`);
});
const taken = "00000000-0000-4000-8000-000000000004";
const off = (over: Record<string, string> = {}) =>
  form({
    confirmed: "1",
    back: "personas",
    meetingId: meeting,
    version: "7",
    positionId: position,
    expected: taken,
    status: "confirmed",
    respondedAt: "",
    ...over,
  });
it("releasing: only after the yes of the dialog, and never without who holds the post", async () => {
  await releasePosition(off({ confirmed: "" }));
  await releasePosition(off({ expected: "" }));
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.redirect.mock.calls).toEqual([
    [`${back}?error=datos`],
    [`${back}?error=datos`],
  ]);
});
it("releasing: sends what the sheet showed and goes back to Personas", async () => {
  await releasePosition(off());
  expect(m.rpc.mock.calls).toEqual([
    [
      "release_meeting_position",
      {
        p_position: position,
        p_version: 7,
        p_expected: taken,
        p_status: "confirmed",
        p_responded_at: null,
      },
    ],
  ]);
  expect(m.revalidate).toHaveBeenCalledWith(back);
  expect(m.redirect).toHaveBeenCalledWith(`${back}?ok=1`);
});
it("releasing: a post that changed meanwhile says so", async () => {
  m.rpc.mockResolvedValue({ data: null, error: withCode("Staffing conflict") });
  await releasePosition(off());
  expect(m.redirect).toHaveBeenCalledWith(`${back}?error=conflicto`);
});
