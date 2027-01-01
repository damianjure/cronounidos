import type { ReactElement, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The real sheet, driven by its own handlers: the state lives in this array and
// every tap renders again.
const hooks = vi.hoisted(() => ({ cells: [] as unknown[], at: 0 }));
vi.mock("react", async (original) => {
  const cell = (first: unknown) => {
    const at = hooks.at++;
    if (!(at in hooks.cells))
      hooks.cells[at] = typeof first === "function" ? first() : first;
    return at;
  };
  return {
    ...(await original<typeof import("react")>()),
    useState: (first: unknown) => {
      const at = cell(first);
      return [
        hooks.cells[at],
        (next: unknown) => {
          hooks.cells[at] =
            typeof next === "function" ? next(hooks.cells[at]) : next;
        },
      ];
    },
    useRef: (first: unknown) => hooks.cells[cell({ current: first })],
    useTransition: () => [false, (run: () => Promise<void>) => void run()],
    useId: () => "id",
    useEffect: () => undefined,
  };
});
const m = vi.hoisted(() => ({ search: vi.fn(), add: vi.fn() }));
vi.mock("@/app/(interno)/repertorio/[id]/actions", () => ({
  addSetlistSong: m.add,
  dropSetlistSong: vi.fn(),
  searchSetlistSongs: m.search,
}));
vi.mock("@/components/ui/detail-sheet", () => ({
  DetailSheet: () => null,
  useDetailStack: () => ({ current: "search" }),
}));
import { AddSongsSheet } from "@/components/music/add-songs-sheet";

type Props = Record<string, unknown> & { children?: ReactNode };
const isElement = (node: unknown): node is ReactElement<Props> =>
  !!node && typeof node === "object" && "props" in node;
const nodes = (node: ReactNode): ReactElement<Props>[] =>
  Array.isArray(node)
    ? node.flatMap(nodes)
    : isElement(node)
      ? [node, ...nodes(node.props.children)]
      : [];
const text = (node: ReactNode): string =>
  Array.isArray(node)
    ? node.map(text).join("")
    : isElement(node)
      ? text(node.props.children)
      : typeof node === "string" || typeof node === "number"
        ? String(node)
        : "";

const tree = (version = 1) => {
  hooks.at = 0;
  return nodes(
    AddSongsSheet({
      meetingId: "m",
      version,
      blocks: [{ blockKey: "b", name: "Alabanza" }],
      items: [],
    }),
  );
};
const type = async (value: string, version = 1) => {
  const input = tree(version).find((n) => n.props.type === "search")!;
  (input.props.onChange as (e: unknown) => void)({ target: { value } });
  await vi.runAllTimersAsync();
};
const missing = () =>
  tree().some((n) => n.type === "p" && text(n) === "No está en la biblioteca.");

beforeEach(() => {
  hooks.cells = [];
  vi.useFakeTimers();
  m.search.mockReset().mockResolvedValue([]);
  m.add.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("«Agregar canciones», before and after searching", () => {
  it("says a song is missing only after looking for it", async () => {
    expect(missing()).toBe(false);
    await type("Sublime");
    expect(m.search).toHaveBeenCalledWith("Sublime");
    expect(missing()).toBe(true);
    await type("");
    expect(missing()).toBe(false);
  });

  it("sends the stored token as soon as it adopts the programme list", async () => {
    const original = 1_200_000_000;
    m.search.mockResolvedValue([
      { id: "one", title: "Primera", area_tag: "music" },
      { id: "two", title: "Segunda", area_tag: "music" },
    ]);
    m.add
      .mockResolvedValueOnce({
        ok: true,
        songId: "one",
        version: 1,
        lyrics: "has",
      })
      .mockResolvedValueOnce({
        ok: true,
        songId: "two",
        version: 2,
        lyrics: "has",
      });
    vi.stubGlobal("requestAnimationFrame", vi.fn());
    const clickAdd = async (title: string) => {
      const button = tree(original).find(
        (n) => n.props["aria-label"] === `Agregar ${title}`,
      )!;
      (button.props.onClick as () => void)();
      await vi.runAllTimersAsync();
    };

    await type("Canciones", original);
    await clickAdd("Primera");
    await clickAdd("Segunda");

    expect(m.add).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ expectedVersion: original }),
    );
    expect(m.add).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ expectedVersion: 1 }),
    );
  });
});
