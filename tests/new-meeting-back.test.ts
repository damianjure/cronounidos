import { beforeEach, describe, expect, it } from "vitest";
import { createSheetEntry } from "@/components/meeting/sheet-entry";
import {
  stepScreen,
  type Step,
} from "@/components/editor/use-new-meeting-back";
import { fakeHistory } from "./helpers/fake-history";

const NEW = "http://app/cronograma/nueva";

let page: ReturnType<typeof fakeHistory>;
let entry: ReturnType<typeof createSheetEntry>;
let now: { step: Step; typed: boolean; asking: boolean };
let asked: number;

/** Moves the form as a tap or a keystroke does, and lets it render. */
const change = (next: Partial<typeof now>) => {
  now = { ...now, ...next };
  entry.sync();
};
const back = () => {
  page.back();
  entry.sync();
};

beforeEach(() => {
  page = fakeHistory("http://app/cronograma", NEW);
  now = { step: "source", typed: false, asking: false };
  asked = 0;
  entry = createSheetEntry(
    page.win,
    stepScreen(() => now, {
      show: (step) => (now = { ...now, step }),
      ask: () => asked++,
    }),
  );
  page.listen(entry.popped);
  entry.sync();
});

describe("the system Back in Nueva reunión", () => {
  it("goes one question back each time and then leaves the screen", () => {
    change({ step: "when" });
    change({ step: "teams" });
    back();
    expect(now.step).toBe("when");
    back();
    expect(now.step).toBe("source");
    expect(page.where()).toMatchObject({ at: 1, href: NEW });
    back();
    expect(page.where().href).toBe("http://app/cronograma");
    expect(asked).toBe(0);
  });

  it("asks before leaving the first question with something typed", () => {
    change({ step: "when" });
    change({ step: "teams", typed: true });
    back();
    back();
    expect([now.step, asked]).toEqual(["source", 0]);
    back();
    expect(asked).toBe(1);
    expect(page.where().href).toBe(NEW);
  });

  it("Back over the question only closes it", () => {
    change({ step: "when", typed: true });
    back();
    back();
    expect(asked).toBe(1);
    // The browser skips the entry under the question and lands on the screen's.
    now = { ...now, asking: true };
    back();
    expect(asked).toBe(1);
    expect(page.where().href).toBe(NEW);
    now = { ...now, asking: false };
    back();
    expect(asked).toBe(2);
  });

  it("adds nothing to the history on the first question", () => {
    expect(page.where()).toMatchObject({ at: 1, total: 2 });
  });

  it("the button «Atrás» leaves no dead step behind", () => {
    change({ step: "when" });
    change({ step: "source" });
    back();
    expect(page.where().href).toBe("http://app/cronograma");
  });

  it("takes its own step off when coming back from the new meeting", () => {
    change({ step: "when" });
    page.win.history.pushState({}, "", "http://app/cronograma/9");
    now = { step: "source", typed: false, asking: false };
    entry = createSheetEntry(
      page.win,
      stepScreen(() => now, { show: () => {}, ask: () => {} }),
    );
    page.listen(entry.popped);
    back();
    expect(page.where()).toMatchObject({ at: 1, href: NEW });
  });
});
