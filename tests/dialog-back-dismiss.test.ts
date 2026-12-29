import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveCancelLabel } from "@/components/ui/confirm-dialog";
import {
  backDismissReducer,
  createMenuRetirer,
  currentSeq,
  stampSeq,
  stepsToBase,
  menuHistoryReducer,
  topEntryOwner,
  type BackDismissState,
  keptDialogMark,
  keptMark,
  withoutMarks,
} from "@/components/ui/use-back-dismiss";

const read = (path: string) => readFileSync(path, "utf8");

describe("resolveCancelLabel", () => {
  it("defaults to Cancelar when the label is missing or blank", () => {
    expect(resolveCancelLabel(undefined)).toBe("Cancelar");
    expect(resolveCancelLabel("")).toBe("Cancelar");
    expect(resolveCancelLabel("   ")).toBe("Cancelar");
  });
  it("keeps an explicit label", () => {
    expect(resolveCancelLabel("Volver")).toBe("Volver");
  });
  it("no AlertDialog.Cancel paints options?.cancelLabel without the function", () => {
    for (const file of [
      "src/components/ui/confirm-dialog.tsx",
      "src/components/ui/reason-dialog.tsx",
    ]) {
      const source = read(file);
      expect(source, file).not.toMatch(/\{\s*options\?\.cancelLabel\s*\}/);
      expect(source, file).toMatch(
        /resolveCancelLabel\(options\?\.cancelLabel\)/,
      );
    }
  });
  it("cancelLabel is optional in ConfirmOptions and ReasonOptions", () => {
    expect(read("src/components/ui/confirm-dialog.tsx")).toMatch(
      /cancelLabel\?: string/,
    );
    expect(read("src/components/ui/reason-dialog.tsx")).toMatch(
      /cancelLabel\?: string/,
    );
  });
});

const closed: BackDismissState = { open: false, entry: "none" };

describe("backDismissReducer", () => {
  it("open pushes one marked entry", () => {
    const r = backDismissReducer(closed, "open");
    expect(r.state).toEqual({ open: true, entry: "pushed" });
    expect(r.effects).toEqual(["push"]);
    expect(backDismissReducer(r.state, "open").effects).toEqual([]);
  });
  it("system back dismisses the dialog and leaves no entry behind", () => {
    const opened = backDismissReducer(closed, "open").state;
    const r = backDismissReducer(opened, "popstate");
    expect(r.state).toEqual(closed);
    expect(r.effects).toEqual(["dismiss"]);
  });
  it("cancel / overlay removes the entry with history.back()", () => {
    const opened = backDismissReducer(closed, "open").state;
    const r = backDismissReducer(opened, "close-cancel");
    expect(r.state).toEqual(closed);
    expect(r.effects).toEqual(["back"]);
  });
  it("confirm retires its own entry (the hook waits for the pop before resolving)", () => {
    const opened = backDismissReducer(closed, "open").state;
    const r = backDismissReducer(opened, "close-confirm");
    expect(r.state).toEqual(closed);
    expect(r.effects).toEqual(["back"]);
  });
  it("a popstate after confirm does not dismiss anything", () => {
    const r = backDismissReducer(closed, "popstate");
    expect(r.effects).toEqual([]);
  });
  it("closing events on a closed dialog are no-ops", () => {
    expect(backDismissReducer(closed, "close-cancel").effects).toEqual([]);
    expect(backDismissReducer(closed, "popstate").effects).toEqual([]);
  });
});

describe("topEntryOwner", () => {
  it("sheet alone", () => {
    expect(topEntryOwner({ cronoDetail: { owner: "a", depth: 1 } })).toBe(
      "sheet",
    );
  });
  it("sheet + open dialog: the dialog owns the top entry", () => {
    expect(
      topEntryOwner({
        cronoDetail: { owner: "a", depth: 1 },
        cronoDialog: { consumed: false },
      }),
    ).toBe("dialog");
  });
  it("dialog closed or consumed: the sheet owns it again", () => {
    expect(
      topEntryOwner({
        cronoDetail: { owner: "a", depth: 1 },
        cronoDialog: { consumed: true },
      }),
    ).toBe("sheet");
    expect(topEntryOwner(null)).toBe("none");
    expect(topEntryOwner({})).toBe("none");
  });
  it("the sheet popstate ignores events while a dialog is on top", () => {
    const source = read("src/components/ui/detail-sheet.tsx");
    expect(source).toMatch(
      /topEntryOwner\(window\.history\.state\) === "dialog"/,
    );
  });
});

describe("menuHistoryReducer", () => {
  const idle = { pushed: false };
  it("opening a menu pushes its own entry once", () => {
    const r = menuHistoryReducer(idle, { type: "menu-open" });
    expect(r.state.pushed).toBe(true);
    expect(r.effects).toEqual(["push"]);
    expect(menuHistoryReducer(r.state, { type: "menu-open" }).effects).toEqual(
      [],
    );
  });
  it("closing by hand (Escape, outside tap) retires the entry", () => {
    const r = menuHistoryReducer(
      { pushed: true },
      { type: "menu-close", anyOpen: false },
    );
    expect(r.effects).toEqual(["back"]);
    expect(r.state.pushed).toBe(false);
  });
  it("closing one menu while another stays open keeps the entry", () => {
    const r = menuHistoryReducer(
      { pushed: true },
      { type: "menu-close", anyOpen: true },
    );
    expect(r.effects).toEqual([]);
  });
  it("system back closes the menus without further history moves", () => {
    const r = menuHistoryReducer(
      { pushed: true },
      { type: "popstate", markerOnTop: false, anyOpen: true },
    );
    expect(r.effects).toEqual(["close-menus"]);
    expect(r.state.pushed).toBe(false);
  });
  it("a route change closes the menus and never goes back", () => {
    const r = menuHistoryReducer({ pushed: true }, { type: "route-change" });
    expect(r.effects).toEqual(["close-menus"]);
    expect(r.state.pushed).toBe(false);
  });
  it("landing on a stale menu entry with no menu open skips it", () => {
    const r = menuHistoryReducer(idle, {
      type: "popstate",
      markerOnTop: true,
      anyOpen: false,
    });
    expect(r.effects).toEqual(["back"]);
  });
  it("a closed menu's toggle after popstate does nothing", () => {
    const r = menuHistoryReducer(idle, { type: "menu-close", anyOpen: false });
    expect(r.effects).toEqual([]);
  });
});

describe("MenuDismiss and the menus that use it", () => {
  it("MenuDismiss reacts to route changes and pushes a history entry", () => {
    const source = read("src/components/menu-dismiss.tsx");
    expect(source).toMatch(/usePathname/);
    expect(source).toMatch(/menuHistoryReducer/);
    expect(source).toMatch(/history\.pushState/);
  });
  it("the positions menu is a data-menu details", () => {
    expect(read("src/components/overflow-menu.tsx")).toMatch(
      /<details[^>]*data-menu/,
    );
    expect(read("src/components/editor/position-actions.tsx")).toMatch(
      /OverflowMenu/,
    );
  });
  it("both dialogs use useBackDismiss and never call history.back themselves", () => {
    for (const file of [
      "src/components/ui/confirm-dialog.tsx",
      "src/components/ui/reason-dialog.tsx",
    ]) {
      const source = read(file);
      expect(source, file).toMatch(/useBackDismiss/);
      expect(source, file).not.toMatch(/history\.back/);
    }
  });
});

describe("cronoSeq: the sheet counts the entries above it", () => {
  it("every pushed entry stamps seq + 1 and keeps Next's fields", () => {
    const sheet = stampSeq({ __NA: true }, { cronoDetail: { depth: 1 } });
    expect(sheet.cronoSeq).toBe(1);
    expect(sheet.__NA).toBe(true);
    const menu = stampSeq(sheet, { cronoMenu: true });
    const dialog = stampSeq(menu, { cronoDialog: { id: "x" } });
    expect([menu.cronoSeq, dialog.cronoSeq]).toEqual([2, 3]);
    expect(currentSeq(null)).toBe(0);
  });
  it("close from sheet + menu + dialog travels all the way to the base", () => {
    const sheet = stampSeq({}, { cronoDetail: { depth: 1 } });
    const menu = stampSeq(sheet, { cronoMenu: true });
    const dialog = stampSeq(menu, { cronoDialog: { id: "x" } });
    expect(stepsToBase(0, sheet, 1)).toBe(-1);
    expect(stepsToBase(0, menu, 1)).toBe(-2);
    expect(stepsToBase(0, dialog, 1)).toBe(-3);
  });
  it("falls back to -depth when the seq was lost (Next replaced the state)", () => {
    expect(stepsToBase(0, { foo: 1 }, 2)).toBe(-2);
    expect(stepsToBase(0, null, 1)).toBe(-1);
    expect(stepsToBase(5, { cronoSeq: 5 }, 1)).toBe(-1);
  });
  it("the sheet stamps and closes with the seq, and dialogs retire before confirming", () => {
    const sheet = read("src/components/ui/detail-sheet.tsx");
    expect(sheet).toMatch(/stepsToBase\(/);
    expect(sheet).not.toMatch(/history\.go\(-depthRef\.current\)/);
    for (const file of [
      "src/components/ui/confirm-dialog.tsx",
      "src/components/ui/reason-dialog.tsx",
    ])
      expect(read(file), file).toMatch(/await retire\(\)|retire\(\)\.then/);
    expect(read("src/components/menu-dismiss.tsx")).toMatch(/stampSeq\(/);
    expect(read("src/components/ui/use-back-dismiss.ts")).toMatch(/stampSeq\(/);
  });
});

describe("block picker", () => {
  const source = read("src/components/editor/block-picker.tsx");
  it("closes with the system Back and retires its entry before leaving", () => {
    expect(source).toMatch(/useBackDismiss\(\s*true,\s*onClose\s*\)/);
    expect(source).toMatch(/await retire\(\)/);
  });
  it("every way out goes through leave(), never a bare onClose/onCreate", () => {
    expect(source).not.toMatch(/onClick=\{onClose\}/);
    expect(source).not.toMatch(/^\s*onCreate\(/m);
  });
});

// A sheet that stays open after saving: Next rewrites the entry on refresh.
// 29/12/2026: after moving on from the stage view, closing what its ⋮ had
// opened closed the stage as well.
describe("keptDialogMark", () => {
  const own = { id: "stage", seq: 3 };
  it("puts back the mark Next dropped, on the same level", () => {
    expect(keptDialogMark({ __NA: true }, own)).toEqual({
      __NA: true,
      cronoDialog: { id: "stage", consumed: false },
      cronoSeq: 3,
    });
  });
  it("leaves an entry that already has an owner alone", () => {
    const marked = { cronoDialog: { id: "stage", consumed: false } };
    expect(keptDialogMark(marked, own)).toBeNull();
    expect(keptDialogMark({ cronoDetail: { depth: 1 } }, own)).toBeNull();
  });
});

describe("keptMark", () => {
  const next = { __NA: true };
  const sheet = (depth: number) => ({ owner: "s", depth, baseSeq: 4 });

  it("puts back the mark of the level the sheet is on, counted from its base", () => {
    expect(keptMark(next, sheet(1))).toEqual({
      ...next,
      cronoDetail: { owner: "s", depth: 1 },
      cronoSeq: 5,
    });
    expect(keptMark(next, sheet(2))).toMatchObject({ cronoSeq: 6 });
  });

  it("replaces the mark of another level: many saves never inflate the count", () => {
    const wrong = { cronoDetail: { owner: "s", depth: 2 }, cronoSeq: 9 };
    const fixed = keptMark(wrong, sheet(1));
    expect(fixed).toMatchObject({
      cronoDetail: { owner: "s", depth: 1 },
      cronoSeq: 5,
    });
    // Closing lands exactly on the entry under the sheet.
    expect(stepsToBase(4, fixed, 1)).toBe(-1);
  });

  it("leaves alone a right mark, an open dialog and a closed sheet", () => {
    const right = { cronoDetail: { owner: "s", depth: 1 }, cronoSeq: 5 };
    expect(keptMark(right, sheet(1))).toBeNull();
    expect(keptMark({ cronoDialog: { consumed: false } }, sheet(1))).toBeNull();
    expect(keptMark(next, sheet(0))).toBeNull();
  });
});

// Seen on the Samsung: reload with a sheet or its question open, open the sheet
// again and the X did nothing.
describe("withoutMarks", () => {
  it("clears what was open and keeps the rest of the entry", () => {
    expect(
      withoutMarks({
        __NA: true,
        cronoSeq: 2,
        cronoGuard: true,
        cronoDetail: { owner: "a", depth: 1 },
        cronoDialog: { id: "b", consumed: false },
        cronoMenu: true,
      }),
    ).toEqual({ __NA: true, cronoSeq: 2, cronoGuard: true });
  });
  it("leaves an entry without marks alone", () => {
    expect([withoutMarks(null), withoutMarks({ __NA: true })]).toEqual([
      null,
      null,
    ]);
  });
});

describe("the entry of a menu closed by a tap outside", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  function setup(below: Record<string, unknown> = {}) {
    const history = {
      state: stampSeq(below, { cronoMenu: true }) as Record<string, unknown>,
      back: vi.fn(),
    };
    let open = false;
    const repeat = vi.fn();
    const menu = createMenuRetirer(
      { history, setTimeout: (run, ms) => setTimeout(run, ms) },
      () => open,
      repeat,
    );
    menu.pushed();
    const click = {
      isTrusted: true,
      target: null,
      preventDefault: vi.fn(),
      stopImmediatePropagation: vi.fn(),
    };
    return { history, menu, repeat, click, reopen: () => (open = true) };
  }

  // A late Back would close the dialog the tap opens, or drop the answer of the
  // save it sends.
  it("goes back at once and holds the click until the Back landed", () => {
    const { history, menu, repeat, click } = setup();
    menu.retire();
    expect(history.back).toHaveBeenCalledTimes(1);
    menu.click(click);
    expect(click.preventDefault).toHaveBeenCalled();
    expect(click.stopImmediatePropagation).toHaveBeenCalled();
    expect(repeat).not.toHaveBeenCalled();
    menu.landed();
    vi.advanceTimersByTime(0);
    expect(repeat).toHaveBeenCalledWith(click);
    vi.advanceTimersByTime(1000);
    expect(repeat).toHaveBeenCalledTimes(1);
  });
  it("lets a click pass when no Back is under way", () => {
    const { menu, repeat, click } = setup();
    menu.click(click);
    menu.retire();
    menu.landed();
    vi.advanceTimersByTime(0);
    menu.click(click);
    expect(click.preventDefault).not.toHaveBeenCalled();
    expect(repeat).not.toHaveBeenCalled();
  });
  it("does not lose the click if the Back never lands", () => {
    const { menu, repeat, click } = setup();
    menu.retire();
    menu.click(click);
    vi.advanceTimersByTime(500);
    expect(repeat).toHaveBeenCalledTimes(1);
  });
  it("leaves alone a dialog already on top", () => {
    const { history, menu } = setup();
    history.state = stampSeq(history.state, {
      cronoDialog: { id: "d", consumed: false },
    });
    menu.retire();
    expect(history.back).not.toHaveBeenCalled();
  });
  it("goes back also inside a sheet, and not if a menu is open again", () => {
    const { history, menu, reopen } = setup({
      cronoDetail: { owner: "s", depth: 1 },
    });
    menu.retire();
    expect(history.back).toHaveBeenCalledTimes(1);
    reopen();
    menu.retire();
    expect(history.back).toHaveBeenCalledTimes(1);
  });
});
