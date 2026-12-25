import { beforeEach, describe, expect, it } from "vitest";
import {
  createSheetEntry,
  type Placed,
} from "@/components/meeting/sheet-entry";

const PERSONAS = "http://app/cronograma/1/personas";
const SAVED = `${PERSONAS}?ok=asignado`;

type Entry = { href: string; state: Record<string, unknown> | null };

/** A browser history that lands synchronously and tells the sheet. */
function browser() {
  const entries: Entry[] = [
    { href: "http://app/cronograma", state: null },
    { href: PERSONAS, state: { __NA: true } },
  ];
  let at = 1;
  let onPop = () => {};
  const go = (steps: number) => {
    at += steps;
    onPop();
  };
  const win = {
    location: {
      get href() {
        return entries[at].href;
      },
    },
    history: {
      get state() {
        return entries[at].state;
      },
      pushState: (state: Entry["state"], _: string, href: string) => {
        entries.splice(++at, entries.length, { href, state });
      },
      replaceState: (state: Entry["state"], _: string, href: string) => {
        entries[at] = { href, state };
      },
      back: () => go(-1),
      go,
    },
  };
  return {
    win: win as unknown as Parameters<typeof createSheetEntry>[0],
    listen: (run: () => void) => (onPop = run),
    back: () => go(-1),
    /** What Next does with the redirect of a save: its own state, no marks. */
    save: (href: string) => {
      const state = { __NA: true };
      if (href === entries[at].href) entries[at] = { href, state };
      else win.history.pushState(state, "", href);
    },
    where: () => ({ at, href: entries[at].href, total: entries.length }),
  };
}

let page: ReturnType<typeof browser>;
let sheets: string[];
let typed: boolean;
let asked: number;
const mount = (placedAt?: Placed) => {
  const entry = createSheetEntry(
    page.win,
    {
      isOpen: () => sheets.length > 0,
      canClose: () => sheets.length === 1 && !typed,
      close: () => (sheets = []),
      stepBack: () => {
        if (typed) asked++;
        else sheets = sheets.slice(0, -1);
      },
    },
    placedAt,
  );
  page.listen(entry.popped);
  return entry;
};

beforeEach(() => {
  page = browser();
  sheets = [];
  typed = false;
  asked = 0;
});

describe("Back with a sheet of Personas open", () => {
  it("closes the sheet and stays on the screen", () => {
    const entry = mount();
    sheets = ["persona"];
    entry.sync();
    page.back();
    entry.sync();
    expect(sheets).toEqual([]);
    expect(page.where()).toMatchObject({ at: 1, href: PERSONAS });
  });

  it("asks and keeps the sheet when something was typed", () => {
    const entry = mount();
    sheets = ["persona"];
    typed = true;
    entry.sync();
    page.back();
    expect(asked).toBe(1);
    expect(sheets).toEqual(["persona"]);
    // Again: the entry is still there, so it asks again instead of leaving.
    page.back();
    expect(asked).toBe(2);
    expect(page.where()).toMatchObject({ at: 2, href: PERSONAS });
  });

  it("goes one sheet up before closing", () => {
    const entry = mount();
    sheets = ["persona", "puesto"];
    entry.sync();
    page.back();
    expect(sheets).toEqual(["persona"]);
    entry.sync();
    page.back();
    expect(sheets).toEqual([]);
    expect(page.where().at).toBe(1);
  });

  it("leaves no dead step when the sheet closes from its buttons", () => {
    const entry = mount();
    sheets = ["persona"];
    entry.sync();
    sheets = [];
    entry.sync();
    expect(page.where()).toMatchObject({ at: 1, href: PERSONAS });
    page.back();
    expect(page.where().at).toBe(0);
  });
});

describe("a save with the sheet open", () => {
  it.each([
    ["another address", SAVED, 3],
    ["the same address", PERSONAS, 1],
  ])("keeps Back on the sheet after a redirect to %s", (_, href, landsAt) => {
    let entry = mount();
    sheets = ["persona"];
    entry.sync();
    page.save(href);
    // The screen may mount again: it receives where the entry was.
    entry = mount(entry.placedAt());
    entry.sync();
    page.back();
    expect(sheets).toEqual([]);
    expect(page.where()).toMatchObject({ at: landsAt, href });
  });

  // Next adds an entry for the redirect of a save even to the same address.
  it.each(["Back", "its button"])(
    "closes once with %s after several saves",
    (how) => {
      const entry = mount();
      sheets = ["persona"];
      entry.sync();
      for (let save = 0; save < 3; save++) {
        page.win.history.pushState({ __NA: true }, "", PERSONAS);
        entry.sync();
      }
      if (how === "Back") page.back();
      else sheets = [];
      expect(sheets).toEqual([]);
      entry.sync();
      expect(page.where()).toMatchObject({ at: 1, href: PERSONAS });
    },
  );

  it("still asks after several saves when something was typed", () => {
    const entry = mount();
    sheets = ["persona"];
    entry.sync();
    page.win.history.pushState({ __NA: true }, "", PERSONAS);
    entry.sync();
    typed = true;
    page.back();
    expect(asked).toBe(1);
    expect(page.where().at).toBe(3);
  });

  it("skips the entry of the sheet closed before the save", () => {
    const entry = mount();
    sheets = ["persona"];
    entry.sync();
    page.save(SAVED);
    sheets = [];
    entry.sync();
    page.back();
    expect(page.where()).toMatchObject({ at: 1, href: PERSONAS });
  });

  it("retires the entry when the save closes the sheet in place", () => {
    const entry = mount();
    sheets = ["persona"];
    entry.sync();
    page.save(PERSONAS);
    sheets = [];
    entry.sync();
    expect(page.where()).toMatchObject({ at: 1, href: PERSONAS });
  });
});

it("a dialog over the sheet handles its own Back", () => {
  const entry = mount();
  sheets = ["persona"];
  typed = true;
  entry.sync();
  page.win.history.pushState(
    { ...page.win.history.state, cronoDialog: { consumed: false } },
    "",
    PERSONAS,
  );
  entry.sync();
  page.back();
  expect(asked).toBe(0);
  expect(sheets).toEqual(["persona"]);
  expect(page.where().at).toBe(2);
});
