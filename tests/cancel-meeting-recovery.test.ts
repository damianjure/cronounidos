import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/(interno)/cronograma/actions", () => ({
  cancelMeeting: vi.fn(),
  readMeetingState: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
import { cancelWithRecovery } from "@/lib/editor/recovery";
import { CancelMeetingView } from "@/components/editor/cancel-meeting-form";

const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const state = (status: string, version: number) => () =>
  Promise.resolve({ ok: true as const, state: { status, version } });

describe("cancel: a lost response is checked against the real state (acta L2436)", () => {
  it("the meeting ended up cancelled: success, nothing to repeat", async () => {
    const out = await cancelWithRecovery({
      send: lost,
      read: state("cancelled", 4),
      sentVersion: 3,
    });
    expect(out.kind).toBe("cancelled");
    expect(out.message).toMatch(/ya quedó cancelada/i);
  });

  it("the write did not land: says so and lets the person retry", async () => {
    const out = await cancelWithRecovery({
      send: lost,
      read: state("published", 3),
      sentVersion: 3,
    });
    expect(out).toMatchObject({ kind: "failed", retry: true });
    expect(out.message).toMatch(/no se canceló/i);
  });

  it("someone else changed it: no retry and no blame on a missing connection", async () => {
    const out = await cancelWithRecovery({
      send: lost,
      read: state("published", 5),
      sentVersion: 3,
    });
    expect(out).toMatchObject({ kind: "failed", retry: false });
    expect(out.message).toMatch(/otra persona modificó/i);
  });

  it("the state cannot be read: asks to reload before repeating", async () => {
    const out = await cancelWithRecovery({
      send: lost,
      read: () => Promise.reject(new TypeError("Failed to fetch")),
      sentVersion: 3,
    });
    expect(out).toMatchObject({ kind: "failed", retry: false });
    expect(out.message).toMatch(/recargá/i);
  });

  it("a normal answer is never second-guessed: no read happens", async () => {
    const read = vi.fn();
    const ok = await cancelWithRecovery({
      send: () => Promise.resolve({ ok: true as const }),
      read,
      sentVersion: 3,
    });
    expect(ok.kind).toBe("cancelled");
    const refused = await cancelWithRecovery({
      send: () =>
        Promise.resolve({ ok: false as const, message: "Reunión cerrada." }),
      read,
      sentVersion: 3,
    });
    expect(refused).toMatchObject({
      kind: "failed",
      retry: true,
      message: "Reunión cerrada.",
    });
    expect(read).not.toHaveBeenCalled();
  });
});

describe("cancel view", () => {
  const view = (outcome: Parameters<typeof CancelMeetingView>[0]["outcome"]) =>
    renderToStaticMarkup(
      h(CancelMeetingView, { outcome, pending: false, onRequest: () => {} }),
    );

  it("before trying, it offers the button", () => {
    expect(view(null)).toContain("Cancelar reunión");
  });

  it("when it ended up cancelled, it says so and offers no button", () => {
    const html = view({
      kind: "cancelled",
      message: "La reunión ya quedó cancelada.",
    });
    expect(html).toContain("La reunión ya quedó cancelada.");
    expect(html).not.toContain("<button");
  });

  it("a failure that can be retried keeps the button and shows the reason", () => {
    const html = view({
      kind: "failed",
      retry: true,
      message: "No se canceló.",
    });
    expect(html).toContain("No se canceló.");
    expect(html).toContain("<button");
  });

  it("a failure that cannot be retried offers no button", () => {
    const html = view({ kind: "failed", retry: false, message: "Recargá." });
    expect(html).toContain("Recargá.");
    expect(html).not.toContain("<button");
  });
});
