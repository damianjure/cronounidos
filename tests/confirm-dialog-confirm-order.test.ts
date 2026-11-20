import { describe, expect, it } from "vitest";
import { composeEventHandlers } from "@radix-ui/primitive";
import { confirmAction } from "@/components/ui/confirm-dialog";

// Radix's AlertDialog.Action composes the child's onClick with
// onOpenChange(false). The child's handler is async (it waits for the
// history entry to retire), so the order in which the two run decides
// whether confirm() resolves true or false.
function press(childHandler: (event: FakeEvent) => unknown) {
  const calls: string[] = [];
  const event = makeEvent();
  const closeByRadix = () => calls.push("settle(false)");
  composeEventHandlers(childHandler, closeByRadix)(event);
  return { calls, event };
}
type FakeEvent = { defaultPrevented: boolean; preventDefault: () => void };
function makeEvent(): FakeEvent {
  const event = {
    defaultPrevented: false,
    preventDefault() {
      event.defaultPrevented = true;
    },
  };
  return event;
}

describe("confirm dialog: pressing the confirm button", () => {
  it("lets Radix close and resolve false when the handler does not prevent default (the bug)", async () => {
    const { calls } = press(async () => {
      await Promise.resolve();
    });
    expect(calls).toEqual(["settle(false)"]);
  });

  it("does not let Radix settle false, and resolves true once the entry retired", async () => {
    const order: string[] = [];
    let release!: () => void;
    const retire = () =>
      new Promise<void>((resolve) => {
        release = () => {
          order.push("retired");
          resolve();
        };
      });
    const settle = (value: boolean) => order.push(`settle(${value})`);

    const event = makeEvent();
    const closeByRadix = () => order.push("settle(false)");
    const pending = composeEventHandlers(
      (e: FakeEvent) => confirmAction(e, retire, settle),
      closeByRadix,
    )(event);
    void pending;

    expect(event.defaultPrevented).toBe(true);
    expect(order).toEqual([]);
    release();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(order).toEqual(["retired", "settle(true)"]);
  });

  it("prevents default synchronously, before any await", () => {
    const event = makeEvent();
    void confirmAction(
      event,
      () => new Promise<void>(() => {}),
      () => {},
    );
    expect(event.defaultPrevented).toBe(true);
  });
});
