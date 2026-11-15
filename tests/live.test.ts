import { it, expect } from "vitest";
import {
  deviationLabel,
  startDeviationLabel,
  timerStatus,
  durationLabel,
  liveTiming,
  minutesLabel,
  type LiveSnapshot,
  liveCommand,
  liveFocus,
  liveSnapshot,
  liveBroadcastAdvance,
  liveControl,
  canActAsController,
} from "@/lib/live/model";
const base = Date.parse("2026-10-18T13:00:00Z");
const time = (seconds: number) => new Date(base + seconds * 1000).toISOString();
function fixture(): LiveSnapshot {
  return {
    meetingId: crypto.randomUUID(),
    revisionId: crypto.randomUUID(),
    title: "Ficticia",
    timezone: "America/Argentina/Buenos_Aires",
    version: 0,
    status: "ready",
    canOperate: true,
    canLead: true,
    canStartClose: true,
    startedAt: null,
    closedAt: null,
    interruptedAt: null,
    closedBy: null,
    activeBlockId: null,
    activePartId: null,
    serverNow: time(0),
    blocks: [600, 300].map((durationSeconds, i) => ({
      id: crypto.randomUUID(),
      name: "Actividad",
      durationSeconds,
      plannedStart: time(i * 600),
      actualStart: null,
      actualEnd: null,
      status: "pending",
      liveNote: null,
      people: [],
      guests: [],
      parts: [],
      participants: [],
      files: [],
    })),
    confirmations: null,
    stageMessage: null,
    messageTeams: [],
  };
}
it("antes de iniciar conserva horarios planificados aunque el servidor consulte antes", () => {
  const s = fixture();
  const t = liveTiming(s, base - 3600000);
  expect(t.eta).toBe(base + 900000);
  expect(t.blocks[0].estimatedStart).toBe(base);
});
it("si la reunión no arrancó a horario, la ETA corre desde ahora", () => {
  const s = fixture();
  const now = base + 3 * 3600000;
  const t = liveTiming(s, now);
  expect(t.blocks[0].estimatedStart).toBe(now);
  expect(t.blocks[0].deviationSeconds).toBe(3 * 3600);
  expect(t.eta).toBe(now + 900000);
});
it("demora real recalcula ETA y no da por finalizada una actividad vencida", () => {
  const s = fixture();
  s.status = "running";
  s.startedAt = time(60);
  s.blocks[0].actualStart = time(60);
  s.blocks[0].status = "running";
  s.activeBlockId = s.blocks[0].id;
  const t = liveTiming(s, base + 700000);
  expect(t.blocks[0].elapsedSeconds).toBe(640);
  expect(t.blocks[0].deviationSeconds).toBe(60);
  expect(t.blocks[1].estimatedStart).toBe(base + 700000);
  expect(t.eta).toBe(base + 1000000);
});
it("adelanto y cierre usan instantes reales; el reloj no retrocede bajo cero", () => {
  const s = fixture();
  s.status = "finished";
  s.startedAt = time(-30);
  s.closedAt = time(500);
  s.blocks[0].actualStart = time(-30);
  s.blocks[0].actualEnd = time(500);
  s.blocks[0].status = "finished";
  const t = liveTiming(s, base + 9000000);
  expect(t.eta).toBe(base + 500000);
  expect(t.blocks[0].elapsedSeconds).toBe(530);
  expect(t.blocks[0].deviationSeconds).toBe(-30);
  expect(durationLabel(-65)).toBe("−01:05");
  expect(durationLabel(600)).toBe("10:00");
  expect(durationLabel(3661)).toBe("01:01:01");
  expect(() => liveTiming(s, NaN)).toThrow();
});
it("transiciones exigen token y versión válida", () => {
  expect(
    liveCommand.safeParse({
      meetingId: crypto.randomUUID(),
      version: 0,
      requestId: crypto.randomUUID(),
      command: "start",
    }).success,
  ).toBe(true);
  expect(
    liveCommand.safeParse({ version: -1, command: "rewind" }).success,
  ).toBe(false);
});

it("desvío de inicio legible para el operador, no un cronómetro", () => {
  expect(deviationLabel(0)).toBe("a tiempo");
  expect(deviationLabel(59)).toBe("a tiempo");
  expect(deviationLabel(-59)).toBe("a tiempo");
  expect(deviationLabel(180)).toBe("+3 min");
  expect(deviationLabel(-150)).toBe("−3 min");
  expect(deviationLabel(7680)).toBe("+2 h 8 min");
  expect(deviationLabel(-460446)).toBe("−127 h 54 min");
  expect(deviationLabel(7200)).toBe("+2 h");
});
it("duraciones previstas en minutos legibles", () => {
  expect(minutesLabel(600)).toBe("10 min");
  expect(minutesLabel(45)).toBe("45 s");
  expect(minutesLabel(3900)).toBe("1 h 5 min");
  expect(minutesLabel(3600)).toBe("1 h");
  expect(minutesLabel(0)).toBe("0 min");
});

function running(s: LiveSnapshot, index: number) {
  s.status = "running";
  s.startedAt = time(0);
  s.blocks.slice(0, index).forEach((b, i) => {
    b.status = "finished";
    b.actualStart = time(i * 600);
    b.actualEnd = time(i * 600 + b.durationSeconds);
  });
  const current = s.blocks[index];
  current.status = "running";
  current.actualStart = s.blocks[index].plannedStart;
  s.activeBlockId = current.id;
  return s;
}
it("antes de iniciar no hay Ahora y Sigue es la primera actividad", () => {
  const s = fixture();
  const focus = liveFocus(s, liveTiming(s, base - 60000), base - 60000);
  expect(focus.active).toBeNull();
  expect(focus.next?.id).toBe(s.blocks[0].id);
  expect(focus.first).toBe(true);
  expect(focus.prepare).toBe(false);
});
it("a mitad de la actividad Sigue no pide prepararse", () => {
  const s = running(fixture(), 0);
  const now = base + 120000;
  const focus = liveFocus(s, liveTiming(s, now), now);
  expect(focus.active?.id).toBe(s.blocks[0].id);
  expect(focus.next?.id).toBe(s.blocks[1].id);
  expect(focus.prepare).toBe(false);
  expect(focus.remainingSeconds).toBe(480);
  expect(focus.overtimeSeconds).toBe(0);
});
it("en los últimos 2 minutos Sigue pasa a Prepararse con su cuenta regresiva", () => {
  const s = running(fixture(), 0);
  const now = base + 540000;
  const focus = liveFocus(s, liveTiming(s, now), now);
  expect(focus.prepare).toBe(true);
  expect(focus.startsInSeconds).toBe(60);
  expect(focus.delayedSeconds).toBe(0);
});
it("pasado de tiempo informa el exceso y la demora de lo que sigue", () => {
  const s = running(fixture(), 0);
  const now = base + 780000;
  const focus = liveFocus(s, liveTiming(s, now), now);
  expect(focus.overtimeSeconds).toBe(180);
  expect(focus.remainingSeconds).toBe(0);
  expect(focus.prepare).toBe(true);
  expect(focus.delayedSeconds).toBe(180);
  expect(focus.startsInSeconds).toBe(0);
});
it("en la última actividad no hay Sigue y se anuncia el cierre", () => {
  const s = running(fixture(), 1);
  const now = base + 660000;
  const focus = liveFocus(s, liveTiming(s, now), now);
  expect(focus.next).toBeNull();
  expect(focus.last).toBe(true);
  expect(focus.prepare).toBe(false);
});
it("una reunión cerrada no tiene Ahora ni Sigue", () => {
  const s = running(fixture(), 1);
  s.status = "finished";
  s.closedAt = time(900);
  s.activeBlockId = null;
  s.blocks[1].status = "finished";
  s.blocks[1].actualEnd = time(900);
  const focus = liveFocus(s, liveTiming(s, base + 960000), base + 960000);
  expect(focus.active).toBeNull();
  expect(focus.next).toBeNull();
  expect(focus.last).toBe(false);
});
it("hasta 3 personas se nombran; con más se resume por equipo", async () => {
  const { peopleSummary } = await import("@/lib/live/model");
  const person = (name: string | null, team: string | null, role: string) => ({
    name,
    team,
    role,
  });
  expect(
    peopleSummary([
      person("Ana Ficticia", "Música", "Batería"),
      person(null, "Música", "Voz"),
    ]),
  ).toEqual({
    mode: "names",
    people: ["Ana Ficticia · Batería", "Persona asignada · Voz"],
  });
  const band = [
    ...Array.from({ length: 8 }, (_, i) =>
      person(`Músico ${i + 1}`, "Música", "Instrumento"),
    ),
    person("Voz 1", "Voces", "Voz"),
    person("Voz 2", "Voces", "Coro"),
    person("Sonido 1", "Sonido", "Consola"),
  ];
  const summary = peopleSummary(band);
  expect(summary.mode).toBe("teams");
  expect(summary).toMatchObject({
    total: 11,
    teams: "Música (8) · Voces (2) · Sonido (1)",
  });
  expect(peopleSummary([])).toEqual({ mode: "names", people: [] });
});
it("un snapshot sin detalles nuevos sigue siendo válido", () => {
  // An older server response without the new fields.
  const { confirmations: _c, ...raw } = fixture();
  void _c;
  const legacy = {
    ...raw,
    blocks: raw.blocks.map(({ liveNote: _n, people: _p, files: _f, ...b }) => {
      void [_n, _p, _f];
      return b;
    }),
  };
  const parsed = liveSnapshot.parse(legacy);
  expect(parsed.confirmations).toBeNull();
  expect(parsed.blocks[0]).toMatchObject({
    liveNote: null,
    people: [],
    files: [],
  });
});
it("mensajes en vivo: destino válido y hasta 80 caracteres", async () => {
  const { liveMessageInput } = await import("@/lib/live/model");
  const meetingId = crypto.randomUUID();
  const team = crypto.randomUUID();
  expect(
    liveMessageInput.parse({
      meetingId,
      target: "stage",
      teamId: null,
      body: "  Estirar 2 min  ",
    }).body,
  ).toBe("Estirar 2 min");
  expect(
    liveMessageInput.safeParse({
      meetingId,
      target: "team",
      teamId: team,
      body: "Hola",
    }).success,
  ).toBe(true);
  for (const bad of [
    { meetingId, target: "team", teamId: null, body: "Hola" },
    { meetingId, target: "all", teamId: team, body: "Hola" },
    { meetingId, target: "stage", teamId: null, body: "   " },
    { meetingId, target: "stage", teamId: null, body: "x".repeat(81) },
    { meetingId, target: "escenario", teamId: null, body: "Hola" },
  ])
    expect(liveMessageInput.safeParse(bad).success).toBe(false);
});
it("el snapshot trae el mensaje de escenario y los equipos para escribir", () => {
  const parsed = liveSnapshot.parse({
    ...fixture(),
    stageMessage: {
      id: crypto.randomUUID(),
      body: "Ir cerrando",
      at: time(30),
    },
    messageTeams: [{ id: crypto.randomUUID(), name: "Música" }],
  });
  expect(parsed.stageMessage?.body).toBe("Ir cerrando");
  expect(parsed.messageTeams[0].name).toBe("Música");
  expect(liveSnapshot.parse(fixture())).toMatchObject({
    stageMessage: null,
    messageTeams: [],
  });
});
it("el tiempo libre en curso cuenta hacia atrás y dice cuándo se retoma", () => {
  const s = fixture();
  s.blocks[0].kind = "free";
  running(s, 0);
  const now = base + 120000;
  const focus = liveFocus(s, liveTiming(s, now), now);
  expect(focus.free).toBe(true);
  expect(focus.remainingSeconds).toBe(480);
  expect(focus.resumesAt).toBe(base + 600000);
});
it("el tiempo libre nunca queda «pasado de tiempo»", () => {
  const s = fixture();
  s.blocks[0].kind = "free";
  running(s, 0);
  const now = base + 780000;
  const focus = liveFocus(s, liveTiming(s, now), now);
  expect(focus.overtimeSeconds).toBe(0);
  expect(focus.remainingSeconds).toBe(0);
  // Whatever follows still shows its real delay.
  expect(focus.delayedSeconds).toBe(180);
  expect(focus.resumesAt).toBe(now);
});
it("el snapshot conserva el tipo de bloque", () => {
  const s = fixture();
  s.blocks[1].kind = "free";
  const parsed = liveSnapshot.parse(JSON.parse(JSON.stringify(s)));
  expect(parsed.blocks.map((b) => b.kind ?? "activity")).toEqual([
    "activity",
    "free",
  ]);
});
it("el snapshot en vivo trae los invitados de cada actividad", () => {
  const s = fixture();
  const raw = JSON.parse(JSON.stringify(s));
  raw.blocks[0].guests = [{ name: "Pr. Juan Ficticio", role: "Predicador" }];
  const parsed = liveSnapshot.parse(raw);
  expect(parsed.blocks[0].guests).toEqual([
    { name: "Pr. Juan Ficticio", role: "Predicador" },
  ]);
  // Older snapshots without guests still parse.
  expect(parsed.blocks[1].guests).toEqual([]);
});
it("broadcast: solo una versión más nueva y bien formada dispara la lectura", () => {
  const payload = {
    version: 5,
    status: "running",
    activeBlockId: "10000000-0000-4000-8000-000000000001",
    serverNow: "2029-10-01T13:00:00+00:00",
    startedAt: "2029-10-01T13:00:00+00:00",
  };
  expect(liveBroadcastAdvance(payload, 4)).toBe(true);
  expect(liveBroadcastAdvance(payload, 5)).toBe(false);
  expect(liveBroadcastAdvance(payload, 9)).toBe(false);
  expect(liveBroadcastAdvance({ ...payload, version: "5" }, 4)).toBe(false);
  expect(liveBroadcastAdvance(null, 4)).toBe(false);
  expect(liveBroadcastAdvance({ ...payload, status: "weird" }, 4)).toBe(false);
  // VIVO-5: the trigger also sends the interrupted status.
  expect(
    liveBroadcastAdvance(
      { ...payload, status: "interrupted", activeBlockId: null },
      4,
    ),
  ).toBe(true);
});
it("control: solo opera quien lo tiene, o cualquiera si está libre; sin dato no bloquea", () => {
  const held = { hasController: true, takenAt: "2029-10-01T13:00:00+00:00" };
  expect(canActAsController({ ...held, isMe: true })).toBe(true);
  expect(canActAsController({ ...held, isMe: false })).toBe(false);
  expect(
    canActAsController({ hasController: false, isMe: false, takenAt: null }),
  ).toBe(true);
  expect(canActAsController(null)).toBe(true);
  expect(liveControl.safeParse({ hasController: "yes" }).success).toBe(false);
});
it("suma participantes y grupos a «Quiénes intervienen» sin inventar nombres", async () => {
  const { blockPeople, liveSnapshot } = await import("@/lib/live/model");
  const raw = fixture();
  const block = {
    ...raw.blocks[0],
    participants: [
      { kind: "person", name: "Ana Ficticia", role: "Oración" },
      { kind: "person", name: null, role: "Lectura" },
      { kind: "group", name: null, role: "Coro" },
    ],
  };
  const parsed = liveSnapshot.parse({ ...raw, blocks: [block] }).blocks[0];
  expect(blockPeople(parsed).map((p) => [p.name, p.role])).toEqual([
    ...parsed.people.map((p) => [p.name, p.role]),
    ["Ana Ficticia", "Oración"],
    [null, "Lectura"],
    ["Coro", null],
  ]);
  // An older server without the key still parses.
  expect(
    liveSnapshot.parse({ ...raw, blocks: [raw.blocks[0]] }).blocks[0]
      .participants,
  ).toEqual([]);
});
// 4.1: the remaining time is read as a state with words, never color alone.
const statusAt = (seconds: number, index = 0) => {
  const s = running(fixture(), index);
  const now = base + index * 600000 + seconds * 1000;
  return timerStatus(liveFocus(s, liveTiming(s, now), now));
};
it("en hora mientras queda más de un cuarto de la actividad", () => {
  expect(statusAt(0)).toEqual({ state: "ok", label: "En hora" });
  expect(statusAt(449)).toEqual({ state: "ok", label: "En hora" });
});
it("último cuarto cuando queda un cuarto o menos, sin pasarse", () => {
  expect(statusAt(450)).toEqual({
    state: "last-quarter",
    label: "Último cuarto",
  });
  expect(statusAt(600)).toEqual({
    state: "last-quarter",
    label: "Último cuarto",
  });
});
it("pasado de tiempo en cuanto se excede la duración", () => {
  expect(statusAt(601)).toEqual({ state: "over", label: "Pasado de tiempo" });
});
it("sin actividad en curso o en tiempo libre no hay estado de color", () => {
  const idle = fixture();
  expect(timerStatus(liveFocus(idle, liveTiming(idle, base), base))).toBeNull();
  const s = running(fixture(), 0);
  s.blocks[0].kind = "free";
  const now = base + 590000;
  expect(timerStatus(liveFocus(s, liveTiming(s, now), now))).toBeNull();
});
it("desvío de inicio en palabras: en hora, tarde, antes y otro día", () => {
  expect(startDeviationLabel(0)).toBe("En hora");
  expect(startDeviationLabel(59)).toBe("En hora");
  expect(startDeviationLabel(-59)).toBe("En hora");
  expect(startDeviationLabel(180)).toBe("+3 min tarde");
  expect(startDeviationLabel(3600 + 300)).toBe("+1 h 5 min tarde");
  expect(startDeviationLabel(-120)).toBe("2 min antes");
  expect(startDeviationLabel(-35 * 3600 - 240)).toBe(
    "Programada para otro día",
  );
  expect(startDeviationLabel(13 * 3600)).toBe("Programada para otro día");
});
