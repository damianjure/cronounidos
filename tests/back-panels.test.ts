import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createPanelEntry,
  createRetireFirst,
} from "@/components/ui/use-back-dismiss";
import { fakeHistory } from "./helpers/fake-history";

const EDITOR = "http://app/cronograma/1";
const read = (path: string) => readFileSync(path, "utf8");

let page: ReturnType<typeof fakeHistory>;
let panels: ReturnType<typeof createPanelEntry>;
beforeEach(() => {
  page = fakeHistory("http://app/cronograma", EDITOR);
  panels = createPanelEntry(page.win, "duration");
  page.listen(panels.popped);
});

describe("Back with duration buttons open", () => {
  it("closes them and stays on the screen", () => {
    const close = vi.fn();
    panels.open(close);
    page.back();
    expect(close).toHaveBeenCalledOnce();
    expect(page.where()).toMatchObject({ at: 1, href: EDITOR });
  });

  it("closing by hand leaves no dead step", async () => {
    const close = vi.fn();
    panels.open(close);
    await panels.leave(close);
    expect(page.where().at).toBe(1);
    expect(close).not.toHaveBeenCalled();
  });

  it("two open rows share one step, whichever closes first", async () => {
    const [a, b] = [vi.fn(), vi.fn()];
    panels.open(a);
    panels.open(b);
    await panels.leave(a);
    expect(page.where().at).toBe(2);
    expect(b).not.toHaveBeenCalled();
    page.back();
    expect(b).toHaveBeenCalledOnce();
    expect(a).not.toHaveBeenCalled();
    expect(page.where().at).toBe(1);
  });

  it("keeps them while a question over them closes", () => {
    const close = vi.fn();
    panels.open(close);
    // A dialog's entry copies the state below and adds its own mark.
    page.win.history.pushState({ cronoDialog: { id: "other" } }, "", EDITOR);
    page.back();
    expect(close).not.toHaveBeenCalled();
  });

  it("is used by the editor row", () => {
    const row = read("src/components/editor/sortable-block.tsx");
    expect(row).toContain("createPanelEntry(window");
    expect(row).not.toMatch(/setDurationOpen\(\(open\) => !open\)/);
  });
});

const click = () => ({
  preventDefault: vi.fn(),
  stopPropagation: vi.fn(),
});

describe("leaving from an open panel", () => {
  it("takes the panel's step off first, then does it once", async () => {
    let landed = () => {};
    const done: string[] = [];
    const retire = vi.fn(
      () => new Promise<void>((resolve) => (landed = resolve)),
    );
    const hold = createRetireFirst(retire, (what: string) => {
      done.push(what);
      // The replayed click passes through here again.
      const again = click();
      void hold(again, what);
      expect(again.preventDefault).not.toHaveBeenCalled();
    });
    const first = click();
    const second = click();
    void hold(first, "send");
    void hold(second, "send");
    expect(first.preventDefault).toHaveBeenCalled();
    expect(second.preventDefault).toHaveBeenCalled();
    expect(done).toEqual([]);
    landed();
    await new Promise((resolve) => setTimeout(resolve));
    expect(done).toEqual(["send"]);
    expect(retire).toHaveBeenCalledOnce();
  });

  it("wraps «Filtros» of Reuniones", () => {
    const screen = read("src/app/(interno)/cronograma/page.tsx");
    expect(screen).toContain('<BackDetails className="schedule-more-filters">');
    const panel = read("src/components/ui/back-details.tsx");
    expect(panel).toContain("useBackDismiss(open");
    expect(panel).toContain("createRetireFirst(");
  });

  it("closes the team request dialog with Back and sends on a clean stack", () => {
    const form = read("src/components/team-request-form.tsx");
    expect(form).toContain("useBackDismiss(");
    expect(form).toContain("createRetireFirst(");
  });
});
