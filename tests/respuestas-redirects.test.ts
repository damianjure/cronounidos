import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  person: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  acceptOwnPersonSuggestion: vi.fn(),
  createOwnPerson: vi.fn(),
  linkOwnPerson: vi.fn(),
  removeUnavailability: vi.fn(),
  respondAvailability: vi.fn(),
  addUnavailability: vi.fn(),
  addUnavailabilityDays: vi.fn(),
}));
vi.mock("@/components/availability/add-days-form", () => ({
  AddDaysForm: () => null,
}));
import Availability from "../src/app/(interno)/disponibilidad/page";
import { submitFeedback } from "../src/app/(interno)/feedback/actions";

const me = "20000000-0000-4000-8000-000000000001";
const other = "20000000-0000-4000-8000-000000000002";
const target = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (error) {
    return String((error as { digest?: string }).digest ?? error);
  }
  return null;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ data: [], error: null });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { person_id: me }, error: null }),
          }),
        }),
      }),
      rpc: m.rpc,
    },
  });
});

const feedbackForm = () => {
  const form = new FormData();
  form.set("requestId", me);
  form.set("category", "all_good");
  form.set("comment", "Comentario ficticio");
  return form;
};
it("feedback validation returns directly to the tab with its error, without writing", async () => {
  expect(await target(() => submitFeedback(new FormData()))).toContain(
    "/bandeja?tab=responder&error=feedback-datos#feedback",
  );
  expect(m.rpc).not.toHaveBeenCalled();
  expect(m.access).not.toHaveBeenCalled();
});
it("feedback persistence failure keeps the error on the canonical tab", async () => {
  m.rpc.mockResolvedValue({ error: true });
  expect(await target(() => submitFeedback(feedbackForm()))).toContain(
    "/bandeja?tab=responder&error=feedback-guardar#feedback",
  );
  expect(m.rpc).toHaveBeenCalledTimes(1);
});
it("feedback success keeps its notice and existing submission payload", async () => {
  expect(await target(() => submitFeedback(feedbackForm()))).toContain(
    "/bandeja?tab=responder&ok=feedback#feedback",
  );
  expect(m.rpc).toHaveBeenCalledTimes(1);
  expect(m.rpc).toHaveBeenCalledWith("submit_meeting_feedback", {
    p_request: me,
    p_category: "all_good",
    p_comment: "Comentario ficticio",
  });
});
it("feedback still requires an approved account", async () => {
  m.access.mockResolvedValue({ state: "pending" });
  expect(await target(() => submitFeedback(feedbackForm()))).toContain(
    "/ingresar",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});
it("/disponibilidad lands on the Disponibilidad tab, keeping notice and form key", async () => {
  expect(
    await target(() =>
      Availability({
        searchParams: Promise.resolve({ ok: "agregado", t: "123" }),
      }),
    ),
  ).toContain("/mi-servicio?tab=disponibilidad&ok=agregado&t=123");
});
it("/disponibilidad?persona=<own person> (where adding and removing days return) lands there too", async () => {
  expect(
    await target(() =>
      Availability({
        searchParams: Promise.resolve({ persona: me, ok: "quitado" }),
      }),
    ),
  ).toContain("/mi-servicio?tab=disponibilidad&ok=quitado");
});
it("the availability redirect preserves errors but does not forward an invalid person", async () => {
  expect(
    await target(() =>
      Availability({
        searchParams: Promise.resolve({ persona: "invalid", error: "permiso" }),
      }),
    ),
  ).toContain("/mi-servicio?tab=disponibilidad&error=permiso");
  expect(m.rpc).not.toHaveBeenCalled();
});
it("/disponibilidad?persona=<someone else> keeps managing that person's days", async () => {
  expect(
    await target(() =>
      Availability({ searchParams: Promise.resolve({ persona: other }) }),
    ),
  ).toBeNull();
});
