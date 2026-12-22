import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { withMaterialAccess } from "../src/lib/meeting-nav";
import { materialStateText } from "../src/lib/music/repertoire";

const key = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const block = (n: number, state: "new" | "prepared", songs = 1) => ({
  blockKey: key(n),
  state,
  songs: Array.from({ length: songs }),
  notes: [],
});

it("Programa and Admin get the «Material» tab, Multimedia's team keeps its own rule", () => {
  expect(withMaterialAccess(["musica"], true, false)).toEqual([
    "musica",
    "material",
  ]);
  expect(withMaterialAccess([], true, false)).toEqual(["material"]);
  expect(withMaterialAccess([], true, true)).toEqual([]);
  expect(withMaterialAccess([], false, false)).toEqual([]);
  expect(withMaterialAccess(["material"], true, false)).toEqual(["material"]);
});

it("the list says how many blocks are new and how many are prepared", () => {
  expect(
    materialStateText({
      blocks: [block(1, "new"), block(2, "new"), block(3, "prepared")],
    }),
  ).toBe("2 actividades nuevas · 1 preparada");
  expect(materialStateText({ blocks: [block(1, "new")] })).toBe(
    "1 actividad nueva",
  );
  expect(materialStateText({ blocks: [block(1, "prepared")] })).toBe(
    "1 preparada",
  );
});

it("blocks with nothing received do not count; a link counts", () => {
  expect(materialStateText({ blocks: [block(1, "new", 0)] })).toBeNull();
  expect(materialStateText({ blocks: [block(1, "new", 0)] }, [key(1)])).toBe(
    "1 actividad nueva",
  );
  expect(materialStateText(null)).toBeNull();
});
