import type { createSheetEntry } from "@/components/meeting/sheet-entry";

type Entry = { href: string; state: Record<string, unknown> | null };

/**
 * A browser history that lands synchronously and tells whoever listens: the
 * screen before, and the one under test on top.
 */
export function fakeHistory(before: string, screen: string) {
  const entries: Entry[] = [
    { href: before, state: null },
    { href: screen, state: { __NA: true } },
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
