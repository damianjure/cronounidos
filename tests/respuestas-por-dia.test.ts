import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { meetingsByDay } = await import("@/lib/respuestas");

// Old issue 8 (08/12/2026): Respuestas is cut by the meeting's day, like
// Avisos: «Hoy», «Ayer», then the date. The order by meeting stays.
const meeting = (id: string, date: string) => ({
  meetingId: id,
  title: `Reunión ${id}`,
  date,
  own: [],
  managesOthers: false,
});
// 08/12/2026 10:00 in Buenos Aires.
const now = Date.parse("2026-12-08T13:00:00Z");

describe("meetingsByDay", () => {
  it("groups meetings of the same day, in their order", () => {
    const groups = meetingsByDay(
      [
        meeting("a", "2026-12-08"),
        meeting("b", "2026-12-08"),
        meeting("c", "2026-12-13"),
      ],
      now,
    );
    expect(groups.map((g) => g.label)).toEqual([
      "Hoy",
      expect.stringMatching(/13 de diciembre/),
    ]);
    expect(groups[0].rows.map((m) => m.meetingId)).toEqual(["a", "b"]);
  });

  it("reads the date in Buenos Aires, not as UTC midnight", () => {
    const [day] = meetingsByDay([meeting("a", "2026-12-07")], now);
    expect(day.label).toBe("Ayer");
  });
});

it("«Ya contestaste» of the Bandeja titles each day group", () => {
  // Pending cards go by meeting date in one list (B1); only the folded
  // answered ones keep the day titles.
  const source = readFileSync("src/components/bandeja/responder.tsx", "utf8");
  expect(source.match(/meetingsByDay\(/g)?.length).toBe(1);
  expect(source).toContain('className="notice-day"');
});
