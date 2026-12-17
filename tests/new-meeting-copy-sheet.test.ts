import { describe, expect, it } from "vitest";
import { defaultCopyOptions } from "@/lib/editor/model";
import {
  COPY_SOURCES_VISIBLE,
  copyOptionsSummary,
  groupCopySources,
  nextFreeDate,
  type PreviousMeeting,
} from "@/lib/new-meeting";

// «Copiar una reunión» (plan UI/UX 17/12/2026): sources grouped under
// «Pasadas» and «Próximas», and the next free date when the copy collides.
const row = (id: string, date: string): PreviousMeeting => ({
  id,
  date,
  title: `Reunión ${id}`,
  startLocalTime: "10:00",
  baseId: null,
});

describe("nextFreeDate", () => {
  // 2026-12-27 is a Sunday: the day that is busy.
  it("is the same weekday of the next week when that one is free", () => {
    expect(nextFreeDate("2026-12-27", ["2026-12-27"])).toBe("2027-01-03");
    expect(nextFreeDate("2026-12-27", [])).toBe("2027-01-03");
  });
  it("skips taken days of the same weekday, a week at a time", () => {
    expect(
      nextFreeDate("2026-12-27", ["2026-12-27", "2027-01-03", "2027-01-10"]),
    ).toBe("2027-01-17");
  });
  it("ignores taken days that are another weekday or before", () => {
    expect(
      nextFreeDate("2026-12-27", ["2027-01-04", "2026-12-20", "2027-01-02"]),
    ).toBe("2027-01-03");
  });
  it("crosses the year and the leap day", () => {
    expect(nextFreeDate("2027-12-26", ["2027-12-26"])).toBe("2028-01-02");
    // 2028-02-27 is a Sunday; 2028-03-05 is the next one.
    expect(nextFreeDate("2028-02-27", ["2028-02-27"])).toBe("2028-03-05");
    expect(nextFreeDate("2028-02-20", ["2028-02-27"])).toBe("2028-03-05");
  });
  it("gives up after a year of busy weeks instead of looping", () => {
    const busy: string[] = [];
    for (let week = 1; week <= 52; week += 1) {
      const day = new Date("2026-12-27T12:00:00Z");
      day.setUTCDate(day.getUTCDate() + week * 7);
      busy.push(day.toISOString().slice(0, 10));
    }
    expect(nextFreeDate("2026-12-27", busy)).toBeNull();
  });
  it("answers null for a malformed date", () => {
    expect(nextFreeDate("27/12/2026", [])).toBeNull();
    expect(nextFreeDate("2026-13-45", [])).toBeNull();
  });
});

describe("copyOptionsSummary", () => {
  it("says «Todo menos notas y mensaje» for what a copy brings by default", () => {
    expect(copyOptionsSummary(defaultCopyOptions)).toBe(
      "Todo menos notas y mensaje",
    );
  });
  it("says everything or nothing at the extremes", () => {
    const all = { ...defaultCopyOptions, notes: true };
    expect(copyOptionsSummary(all)).toBe("Todo");
    const none = Object.fromEntries(
      Object.keys(all).map((key) => [key, false]),
    ) as typeof all;
    expect(copyOptionsSummary(none)).toBe("Nada");
  });
  it("lists what is kept when more than two parts are left out", () => {
    expect(
      copyOptionsSummary({
        structure: true,
        responsibles: true,
        songs: false,
        announcements: false,
        notes: false,
        resources: false,
      }),
    ).toBe("Estructura, responsables");
  });
});

describe("groupCopySources", () => {
  const today = "2026-12-17";
  const sorted = [
    row("hoy", "2026-12-17"),
    row("ayer", "2026-12-16"),
    row("vieja", "2026-12-10"),
    row("cerca", "2026-12-18"),
    row("lejos", "2026-12-27"),
  ];
  it("splits the latestPerMeeting order into past and ahead, keeping it", () => {
    const groups = groupCopySources(sorted, today);
    expect(groups.past.map((r) => r.id)).toEqual(["hoy", "ayer", "vieja"]);
    expect(groups.ahead.map((r) => r.id)).toEqual(["cerca", "lejos"]);
  });
  it("shows a few of each and counts the rest", () => {
    const many = [
      ...["a", "b", "c", "d", "e", "f", "g"].map((id, i) =>
        row(id, `2026-12-${String(16 - i).padStart(2, "0")}`),
      ),
      row("x", "2026-12-20"),
    ];
    const groups = groupCopySources(many, today);
    expect(groups.past).toHaveLength(7);
    expect(groups.visiblePast.map((r) => r.id)).toEqual(
      ["a", "b", "c", "d", "e", "f", "g"].slice(0, COPY_SOURCES_VISIBLE),
    );
    expect(groups.morePast).toBe(7 - COPY_SOURCES_VISIBLE);
    expect(groups.visibleAhead.map((r) => r.id)).toEqual(["x"]);
    expect(groups.moreAhead).toBe(0);
  });
  it("has nothing hidden when the lists are short", () => {
    const groups = groupCopySources([row("a", "2026-12-01")], today);
    expect(groups.morePast).toBe(0);
    expect(groups.ahead).toEqual([]);
  });
});
