import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { resolveCancelLabel } from "@/components/ui/confirm-dialog";
import {
  backDismissReducer,
  menuHistoryReducer,
  topEntryOwner,
  type BackDismissState,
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
  it("confirm never goes back: it marks the entry consumed", () => {
    const opened = backDismissReducer(closed, "open").state;
    const r = backDismissReducer(opened, "close-confirm");
    expect(r.state).toEqual({ open: false, entry: "consumed" });
    expect(r.effects).toEqual(["consume"]);
    expect(r.effects).not.toContain("back");
  });
  it("a popstate after confirm does not dismiss anything", () => {
    const consumed: BackDismissState = { open: false, entry: "consumed" };
    const r = backDismissReducer(consumed, "popstate");
    expect(r.effects).toEqual([]);
    expect(r.state).toEqual(closed);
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
  it("both dialogs use useBackDismiss and confirm never calls history.back", () => {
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
