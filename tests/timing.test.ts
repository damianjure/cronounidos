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
      {
        name: "Bienvenida",
        plannedStart: at(0),
        plannedSeconds: 600,
        actualStart: at(2),
        actualSeconds: 720,
      },
      {
        name: "Mensaje",
        plannedStart: at(10),
        plannedSeconds: 1200,
        actualStart: at(14),
        actualSeconds: 960,
      },
      {
        name: "Cierre",
        plannedStart: at(30),
        plannedSeconds: 300,
        actualStart: null,
        actualSeconds: null,
      },
    ],
  },
])[0];
it("compara inicio y duración previstos con los reales, en minutos", () => {
  const { rows } = timingRows(meeting);
  expect(rows).toEqual([
    {
      name: "Bienvenida",
      plannedStart: at(0),
      actualStart: at(2),
      startDiff: 2,
      plannedMinutes: 10,
      actualMinutes: 12,
      durationDiff: 2,
      onTime: false,
      executed: true,
      free: false,
      endedByClose: false,
    },
    {
      name: "Mensaje",
      plannedStart: at(10),
      actualStart: at(14),
      startDiff: 4,
      plannedMinutes: 20,
      actualMinutes: 16,
      durationDiff: -4,
      onTime: true,
      executed: true,
      free: false,
      endedByClose: false,
    },
    {
      name: "Cierre",
      plannedStart: at(30),
      actualStart: null,
      startDiff: null,
      plannedMinutes: 5,
      actualMinutes: null,
      durationDiff: null,
      onTime: false,
      executed: false,
      free: false,
      endedByClose: false,
    },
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
it("lista el tiempo libre como Libre y no lo cuenta como actividad", () => {
  const withFree = timingReport.parse([
    {
      ...meeting,
      plannedSeconds: 2100,
      blocks: [
        ...meeting.blocks.slice(0, 2),
        {
          name: "Tiempo libre",
          free: true,
          plannedStart: at(30),
          plannedSeconds: 300,
          actualStart: at(30),
          actualSeconds: 240,
        },
        meeting.blocks[2],
      ],
    },
  ])[0];
  const { rows, summary } = timingRows(withFree);
  expect(rows[2]).toMatchObject({
    name: "Libre",
    free: true,
    plannedMinutes: 5,
    actualMinutes: 4,
  });
  expect(summary).toMatchObject({
    executed: 2,
    total: 3,
    onTime: 1,
    plannedMinutes: 35,
  });
  expect(timingRows(meeting).rows.every((r) => !r.free)).toBe(true);
});

it("E15: una actividad cortada por el cierre se marca y se sabe quién cerró; los informes viejos siguen leyéndose", () => {
  const meeting = timingReport.parse([
    {
      meetingId: "00000000-0000-4000-8000-000000000001",
      title: "Reunión",
      date: "2030-01-05",
      plannedStart: "2030-01-05T13:00:00Z",
      startedAt: "2030-01-05T13:02:00Z",
      closedAt: "2030-01-05T13:30:00Z",
      closedBy: "Ana",
      plannedSeconds: 1800,
      actualSeconds: 1680,
      blocks: [
        {
          name: "Mensaje",
          plannedStart: "2030-01-05T13:10:00Z",
          plannedSeconds: 1200,
          actualStart: "2030-01-05T13:14:00Z",
          actualSeconds: 960,
          endedByClose: true,
        },
      ],
    },
    {
      meetingId: "00000000-0000-4000-8000-000000000002",
      title: "Vieja",
      date: "2029-01-05",
      plannedStart: "2029-01-05T13:00:00Z",
      startedAt: "2029-01-05T13:00:00Z",
      closedAt: "2029-01-05T14:00:00Z",
      plannedSeconds: 600,
      actualSeconds: 3600,
      blocks: [],
    },
  ]);
  expect(meeting[0].closedBy).toBe("Ana");
  expect(timingRows(meeting[0]).rows[0].endedByClose).toBe(true);
  expect(meeting[1].closedBy).toBeNull();
});
