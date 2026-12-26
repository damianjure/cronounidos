import { describe, expect, it, vi } from "vitest";
import { closeOrDismiss } from "@/components/ui/detail-sheet";

const history = (state: unknown) => ({ state, back: vi.fn() });

// Android hands Back to the sheet even when a question is open over it.
describe("a sheet asked to close with a question over it", () => {
  it("closes only the question", () => {
    const top = history({ cronoDetail: {}, cronoDialog: { consumed: false } });
    const close = vi.fn();
    closeOrDismiss(top, close);
    expect(top.back).toHaveBeenCalledOnce();
    expect(close).not.toHaveBeenCalled();
  });
  it.each([{ cronoDetail: {} }, null])(
    "closes the sheet when there is no question (%o)",
    (state) => {
      const top = history(state);
      const close = vi.fn();
      closeOrDismiss(top, close);
      expect(close).toHaveBeenCalledOnce();
      expect(top.back).not.toHaveBeenCalled();
    },
  );
});
