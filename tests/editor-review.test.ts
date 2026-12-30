import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ context: vi.fn() }));
// Plan 4.3: las acciones del editor preguntan por la reunión (el ensayo de
// un equipo se edita con `can_edit_rehearsal`). Misma sesión en las pruebas.
vi.mock("@/lib/editor/server", () => ({
  editorContext: m.context,
  meetingEditorContext: m.context,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
import {
  returnReview,
  submitForReview,
} from "../src/app/(interno)/cronograma/actions";
import {
  reviewAfterSave,
  reviewPanelState,
  reviewSchema,
  SENT_MESSAGE,
} from "../src/lib/editor/review";

const meeting = "11111111-1111-4111-8111-111111111111";
const pending = {
  status: "pending" as const,
  submittedAt: "2026-11-03T12:00:00Z",
  submittedBy: "Ana Demo",
  stale: false,
  returnReason: null,
  returnedAt: null,
};

describe("reviewPanelState", () => {
  const base = {
    dirty: false,
    busy: false,
    blockCount: 2,
    review: null,
    revisionId: "draft",
    publishedRevisionId: "published",
  };
  it("offers sending to who cannot publish, and asks to save first", () => {
    expect(reviewPanelState({ ...base, canPublish: false })).toMatchObject({
      showSubmit: true,
      submitDisabled: false,
      showReview: false,
    });
    const dirty = reviewPanelState({ ...base, canPublish: false, dirty: true });
    expect(dirty.submitDisabled).toBe(true);
    expect(dirty.submitNote).toContain("Guardá el borrador");
  });
  it("does not offer sending to who can publish; shows pending changes instead", () => {
    expect(reviewPanelState({ ...base, canPublish: true }).showSubmit).toBe(
      false,
    );
    expect(
      reviewPanelState({ ...base, canPublish: true, review: pending }),
    ).toMatchObject({ showReview: true, showPending: true });
  });
  it("shows «En espera» to the sender instead of the button, and the return reason", () => {
    expect(
      reviewPanelState({ ...base, canPublish: false, review: pending }),
    ).toMatchObject({
      showSubmit: false,
      showPending: true,
      showReview: false,
    });
    const returned = {
      ...pending,
      status: "returned" as const,
      returnReason: "Falta algo",
    };
    expect(
      reviewPanelState({ ...base, canPublish: false, review: returned }),
    ).toMatchObject({ showSubmit: true, showReturned: true });
  });
  it("lets the sender resend a pending review whose draft changed since sending", () => {
    const stale = { ...pending, stale: true };
    expect(
      reviewPanelState({ ...base, canPublish: false, review: stale }),
    ).toMatchObject({
      showSubmit: true,
      resubmit: true,
      showPending: true,
      submitDisabled: false,
    });
    // Unsaved edits still have to be saved before resending.
    expect(
      reviewPanelState({
        ...base,
        canPublish: false,
        review: stale,
        dirty: true,
      }).submitDisabled,
    ).toBe(true);
    // Up to date: nothing to resend; publishers never get the button.
    expect(
      reviewPanelState({ ...base, canPublish: false, review: pending })
        .resubmit,
    ).toBe(false);
    expect(
      reviewPanelState({ ...base, canPublish: true, review: stale }).showSubmit,
    ).toBe(false);
  });
  it("flags a draft edited after sending", () => {
    expect(
      reviewPanelState({
        ...base,
        canPublish: true,
        review: { ...pending, stale: true },
      }).staleNote,
    ).toContain("editó después");
  });
  it.each([
    [null, null],
    ["published", "published"],
    [null, "published"],
  ])(
    "hides submission without a saved draft (%s, %s)",
    (revisionId, publishedRevisionId) => {
      const state = reviewPanelState({
        ...base,
        canPublish: false,
        revisionId,
        publishedRevisionId,
      });
      expect(state.showSubmit).toBe(false);
      expect(state.submitNote).toBe(
        "Primero editá el programa: no hay cambios para revisar.",
      );
    },
  );
  it("allows the first saved draft before initial publication", () => {
    expect(
      reviewPanelState({
        ...base,
        canPublish: false,
        publishedRevisionId: null,
      }),
    ).toMatchObject({ showSubmit: true, submitDisabled: false });
  });
  it("asks to save unsaved changes without offering an invalid submission", () => {
    expect(
      reviewPanelState({
        ...base,
        canPublish: false,
        revisionId: "published",
        dirty: true,
      }),
    ).toMatchObject({
      showSubmit: false,
      submitNote: "Guardá el borrador antes de enviarlo a revisión.",
    });
  });
  it("does not tell publishers to create a draft for review", () => {
    expect(
      reviewPanelState({ ...base, canPublish: true, revisionId: null }),
    ).toMatchObject({ showSubmit: false, submitNote: null });
  });
  it("parses the database payload and rejects other shapes", () => {
    expect(reviewSchema.parse(null)).toBeNull();
    expect(reviewSchema.parse(pending)?.status).toBe("pending");
    expect(reviewSchema.safeParse({ status: "draft" }).success).toBe(false);
  });
});

describe("review actions", () => {
  it("explains a draft removed or published before the review request", async () => {
    m.context.mockResolvedValue({
      client: {
        rpc: vi.fn().mockResolvedValue({
          data: null,
          error: { code: "CU303", message: "Draft revision required" },
        }),
      },
    });
    await expect(submitForReview(meeting, 4)).resolves.toEqual({
      ok: false,
      message: "Primero editá el programa: no hay cambios para revisar.",
    });
  });
  it("send the saved version and return the review", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: { status: "pending" }, error: null })
      .mockResolvedValueOnce({ data: pending, error: null });
    m.context.mockResolvedValue({ client: { rpc } });
    await expect(submitForReview(meeting, 4)).resolves.toEqual({
      ok: true,
      review: pending,
    });
    expect(rpc).toHaveBeenNthCalledWith(1, "submit_meeting_for_review", {
      p_meeting: meeting,
      p_expected_version: 4,
    });
  });
  it("turn database errors into readable messages", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "CU001", message: "Version conflict" },
    });
    m.context.mockResolvedValue({ client: { rpc } });
    const result = await submitForReview(meeting, 4);
    expect(result).toMatchObject({ ok: false });
    expect(JSON.stringify(result)).not.toContain("Version conflict");
  });
  it("return needs a reason and never reaches the database without one", async () => {
    const rpc = vi.fn();
    m.context.mockResolvedValue({ client: { rpc } });
    await expect(returnReview(meeting, "   ")).resolves.toMatchObject({
      ok: false,
    });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("return sends the trimmed reason", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({
        data: { ...pending, status: "returned", returnReason: "Falta" },
        error: null,
      });
    m.context.mockResolvedValue({ client: { rpc } });
    const result = await returnReview(meeting, "  Falta  ");
    expect(result).toMatchObject({ ok: true });
    expect(rpc).toHaveBeenNthCalledWith(1, "return_meeting_review", {
      p_meeting: meeting,
      p_reason: "Falta",
    });
  });
  it("surface a lost permission as a message", async () => {
    m.context.mockRejectedValue(
      new Error("Tu sesión venció. Ingresá de nuevo."),
    );
    await expect(returnReview(meeting, "x")).resolves.toEqual({
      ok: false,
      message: "Tu sesión venció. Ingresá de nuevo.",
    });
  });
});

describe("reviewAfterSave", () => {
  it("makes a pending review resendable immediately after a successful save", () => {
    const next = reviewAfterSave(pending);
    expect(next).toMatchObject({ status: "pending", stale: true });
    expect(pending.stale).toBe(false);
    expect(
      reviewPanelState({
        canPublish: false,
        review: next,
        dirty: false,
        busy: false,
        revisionId: "draft",
        publishedRevisionId: "published",
        blockCount: 1,
      }),
    ).toMatchObject({ showSubmit: true, resubmit: true });
  });
  it("does not invent reviews or alter a returned review", () => {
    expect(reviewAfterSave(null)).toBeNull();
    const returned = { ...pending, status: "returned" as const };
    expect(reviewAfterSave(returned)).toBe(returned);
  });
});

// The notice goes to every Coordinador de reunión who can publish and to Admin.
it("names everyone who can approve what was sent", () => {
  expect(SENT_MESSAGE).toBe(
    "Enviado. Lo aprueba el Coordinador de reunión o Admin.",
  );
});
