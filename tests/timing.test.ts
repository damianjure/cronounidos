import { expect, it } from "vitest";
import { timingReport, timingRows } from "@/lib/reports";
const at = (minute: number) =>
  new Date(Date.parse("2030-01-05T13:00:00Z") + minute * 60000).toISOString();
const meeting = timingReport.parse([
  {
    meetingId: "96000000-0000-4000-8000-000000000300",
    title: "Reunión",
    date: "2030-01-05",
    plannedStart: at(0),
    startedAt: at(2),
    closedAt: at(30),
    plannedSeconds: 1800,
    actualSeconds: 1680,
    blocks: [
      { name: "Bienvenida", plannedStart: at(0), plannedSeconds: 600, actualStart: at(2), actualSeconds: 720 },
      { name: "Mensaje", plannedStart: at(10), plannedSeconds: 1200, actualStart: at(14), actualSeconds: 960 },
      { name: "Cierre", plannedStart: at(30), plannedSeconds: 300, actualStart: null, actualSeconds: null },
    ],
  },
])[0];
it("compara inicio y duración previstos con los reales, en minutos", () => {
  const { rows } = timingRows(meeting);
  expect(rows).toEqual([
    { name: "Bienvenida", plannedStart: at(0), actualStart: at(2), startDiff: 2, plannedMinutes: 10, actualMinutes: 12, durationDiff: 2, onTime: false, executed: true },
    { name: "Mensaje", plannedStart: at(10), actualStart: at(14), startDiff: 4, plannedMinutes: 20, actualMinutes: 16, durationDiff: -4, onTime: true, executed: true },
    { name: "Cierre", plannedStart: at(30), actualStart: null, startDiff: null, plannedMinutes: 5, actualMinutes: null, durationDiff: null, onTime: false, executed: false },
  ]);
});
it("resume cuántas actividades se cumplieron y el desvío total", () => {
  expect(timingRows(meeting).summary).toEqual({
    executed: 2,
    total: 3,
    onTime: 1,
    startDiff: 2,
    plannedMinutes: 30,
    actualMinutes: 28,
    totalDiff: -2,
  });
});
it("una actividad con hasta 1 minuto de más sigue a tiempo", () => {
  const close = timingReport.parse([
    { ...meeting, blocks: [{ ...meeting.blocks[0], actualSeconds: 660 }] },
  ])[0];
  expect(timingRows(close).rows[0].onTime).toBe(true);
});
