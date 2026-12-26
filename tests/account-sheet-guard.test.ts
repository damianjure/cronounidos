import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSheetGuard } from "@/components/account-sheet";

let dirty: boolean;
let open: boolean;
let answer: boolean;
let state: unknown;
const ask = vi.fn(async () => answer);
const back = vi.fn();
const discard = vi.fn(() => {
  dirty = false;
});
const make = () =>
  createSheetGuard(
    {
      unsaved: () => dirty,
      ask,
      discard,
      isOpen: () => open,
      close: () => (open = false),
      reopen: () => (open = true),
      history: () => ({ state, back }),
    },
    { current: false },
  );
const cancelEvent = (cancelable = true) => ({
  cancelable,
  preventDefault: vi.fn(),
});
const settle = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => {
  vi.clearAllMocks();
  dirty = true;
  open = true;
  answer = false;
  state = null;
});

describe("Back on a sheet of Mi cuenta", () => {
  it("leaves the browser to close it when nothing was typed", () => {
    dirty = false;
    const event = cancelEvent();
    make().cancel(event);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(ask).not.toHaveBeenCalled();
  });

  it("asks and stays when something was typed", async () => {
    const event = cancelEvent();
    make().cancel(event);
    await settle();
    expect(event.preventDefault).toHaveBeenCalled();
    expect(ask).toHaveBeenCalledOnce();
    expect(open).toBe(true);
    expect(discard).not.toHaveBeenCalled();
  });

  it("discards what was typed and closes on «Cerrar sin guardar»", async () => {
    answer = true;
    make().cancel(cancelEvent());
    await settle();
    expect(discard).toHaveBeenCalledOnce();
    expect(open).toBe(false);
  });

  it("Back over the question closes the question, not the sheet", () => {
    state = { cronoDialog: { consumed: false } };
    make().cancel(cancelEvent());
    expect(back).toHaveBeenCalledOnce();
    expect(ask).not.toHaveBeenCalled();
    expect(open).toBe(true);
  });

  it("shows the sheet again if the browser closed it on its own", async () => {
    const guard = make();
    guard.cancel(cancelEvent(false));
    open = false;
    guard.closed();
    await settle();
    expect(open).toBe(true);
    expect(ask).toHaveBeenCalledOnce();
  });

  it("guards every sheet with a form, and the close button", () => {
    const sheet = readFileSync("src/components/account-sheet.tsx", "utf8");
    expect(sheet).toContain("onClick={close}");
    const page = readFileSync("src/app/cuenta/page.tsx", "utf8");
    // Every sheet of «Mi cuenta» with a form to send.
    for (const id of ["data", "teams", "access", "notices"])
      expect(page).toMatch(new RegExp(`id="account-${id}"\\s+guarded`));
  });
});
