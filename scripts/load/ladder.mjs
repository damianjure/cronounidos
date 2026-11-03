// Load ladder: N simultaneous members browse, confirm and follow a live meeting
// while an operator advances it. Local Supabase + local `next start` only.
//
//   APP_URL=http://127.0.0.1:3103 STEPS=10,20,30,50,100 DURATION_S=45 \
//     node scripts/load/ladder.mjs > /tmp/ladder.json
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import {
  ROLE,
  call,
  ensureFixture,
  localStack,
  mintToken,
  publishedMeeting,
  rpcClient,
  sessionCookie,
  stats,
} from "./lib.mjs";

const exec = promisify(execFile);
const APP = process.env.APP_URL ?? "http://127.0.0.1:3103";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(APP))
  throw new Error("APP_URL debe ser una app local (127.0.0.1).");
const STEPS = (process.env.STEPS ?? "10,20,30,50,100").split(",").map(Number);
const DURATION = Number(process.env.DURATION_S ?? 45) * 1000;
const THINK = (process.env.THINK_MS ?? "1000-3000").split("-").map(Number);
const ADVANCE_MS = Number(process.env.ADVANCE_MS ?? 5000);
const TIMEOUT_MS = 20_000;

const stack = localStack();
const fx = await ensureFixture(stack, Math.max(...STEPS));
const adminClient = rpcClient(stack, mintToken(stack, fx.users[ROLE.admin]));
const operator = rpcClient(
  stack,
  mintToken(stack, fx.users[ROLE.operators[0]]),
);
const members = fx.users.slice(ROLE.firstMember);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const think = () =>
  sleep(THINK[0] + Math.random() * ((THINK[1] ?? THINK[0]) - THINK[0]));

async function page(path, cookie, marker) {
  const res = await fetch(APP + path, {
    headers: cookie ? { cookie } : {},
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await res.text();
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  if (!body.includes(marker)) throw new Error("contenido incompleto");
}

async function confirmOwn(vu, meetingId) {
  const t0 = performance.now();
  const { data, error } = await vu.client
    .from("assignments")
    .select("id,status,responded_at")
    .eq("meeting_id", meetingId)
    .eq("person_id", vu.user.personId)
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
  vu.record("rest_leer_asignacion", performance.now() - t0, error?.message);
  if (error || !data?.length) return;
  const a = data[0];
  const t1 = performance.now();
  const res = await vu.client
    .rpc("respond_assignments", {
      p_meeting: meetingId,
      p_person: vu.user.personId,
      p_status: a.status === "confirmed" ? "pending" : "confirmed",
      p_expected: [{ id: a.id, status: a.status, respondedAt: a.responded_at }],
    })
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
  vu.record("rpc_confirmar", performance.now() - t1, res.error?.message);
}

const ACTIONS = [
  [20, "pagina_inicio", (vu) => page("/inicio", vu.cookie, "</html>")],
  [
    15,
    "pagina_en_vivo",
    (vu, m) => page(`/en-vivo/${m.id}`, vu.cookie, m.title),
  ],
  [
    10,
    "pagina_confirmaciones",
    (vu, m) => page(`/confirmaciones?meeting=${m.id}`, vu.cookie, m.title),
  ],
  [10, "pagina_calendario", (vu) => page("/calendario", vu.cookie, "</html>")],
  [
    10,
    "pagina_publica_anonima",
    (_, m) => page(`/reuniones/${m.id}`, null, "Actividad 1"),
  ],
  [
    20,
    "rpc_snapshot_en_vivo",
    async (vu, m) => {
      const { error } = await vu.client
        .rpc("get_live_snapshot", { p_meeting: m.id })
        .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
      if (error) throw new Error(error.message);
    },
  ],
  [15, "confirmar", (vu, m) => confirmOwn(vu, m.id)],
];
const pick = () => {
  let r = Math.random() * 100;
  for (const a of ACTIONS) if ((r -= a[0]) < 0) return a;
  return ACTIONS[0];
};

async function resources() {
  try {
    const { stdout } = await exec("docker", [
      "stats",
      "--no-stream",
      "--format",
      "{{.Name}} {{.CPUPerc}} {{.MemUsage}}",
    ]);
    const lines = stdout
      .split("\n")
      .filter(
        (l) =>
          /cronounidos/.test(l) && /_(db|rest|realtime|kong|auth)_/.test(l),
      );
    const port = APP.split(":").pop();
    const { stdout: pid } = await exec("lsof", [
      "-tiTCP:" + port,
      "-sTCP:LISTEN",
    ]);
    const { stdout: ps } = await exec("ps", [
      "-o",
      "%cpu=,rss=",
      "-p",
      pid.trim().split("\n")[0],
    ]);
    const [cpu, rss] = ps.trim().split(/\s+/);
    return [
      ...lines.map((l) =>
        l.replace("supabase_", "").replace("_cronounidos", ""),
      ),
      `next ${cpu}% ${Math.round(rss / 1024)}MiB`,
    ];
  } catch (e) {
    return [`sin datos: ${e.message}`];
  }
}

async function step(n) {
  const title = `Carga ${n} usuarios ${new Date().toISOString().slice(11, 19)}`;
  const vusers = members.slice(0, n);
  const snap = await publishedMeeting(
    stack,
    fx,
    adminClient,
    title,
    40,
    vusers,
  );
  const m = { id: snap.meetingId, title };
  let live = await call(operator, "transition_live", {
    p_meeting: m.id,
    p_version: 0,
    p_request: randomUUID(),
    p_command: "start",
  });

  const samples = new Map();
  const errors = new Map();
  const sentAt = new Map(); // live version -> operator click time
  const rtLatency = [];
  const vus = await Promise.all(
    vusers.map(async (user) => {
      const token = mintToken(stack, user);
      const vu = {
        user,
        token,
        client: rpcClient(stack, token),
        cookie: await sessionCookie(stack, user, token),
        events: 0,
        record(name, ms, error) {
          if (!samples.has(name)) samples.set(name, []);
          samples.get(name).push(ms);
          if (error) {
            const key = `${name}: ${String(error).slice(0, 80)}`;
            errors.set(key, (errors.get(key) ?? 0) + 1);
          }
        },
      };
      return vu;
    }),
  );

  // Every member keeps the live channel open, as the live console does.
  const subT0 = performance.now();
  const subscribed = await Promise.all(
    vus.map(async (vu) => {
      await vu.client.realtime.setAuth(vu.token);
      return new Promise((resolve) => {
        const timer = setTimeout(() => resolve(false), TIMEOUT_MS);
        vu.channel = vu.client
          .channel(`carga:${m.id}:${vu.user.i}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "meeting_live_state",
              filter: `meeting_id=eq.${m.id}`,
            },
            (p) => {
              vu.events++;
              const at = sentAt.get(p.new?.version);
              if (at) rtLatency.push(performance.now() - at);
            },
          )
          .subscribe((status) => {
            if (status === "SUBSCRIBED") {
              clearTimeout(timer);
              resolve(true);
            }
            if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
              clearTimeout(timer);
              resolve(false);
            }
          });
      });
    }),
  );
  const subMs = performance.now() - subT0;

  const resourceSamples = [];
  const end = performance.now() + DURATION;
  const opTimes = [];
  let advances = 0;
  const operatorLoop = (async () => {
    while (performance.now() + ADVANCE_MS < end) {
      await sleep(ADVANCE_MS);
      const t0 = performance.now();
      sentAt.set(live.version + 1, t0);
      try {
        live = await call(operator, "transition_live", {
          p_meeting: m.id,
          p_version: live.version,
          p_request: randomUUID(),
          p_command: "next",
        });
        advances++;
      } catch (e) {
        errors.set(
          `operador: ${e.message}`,
          (errors.get(`operador: ${e.message}`) ?? 0) + 1,
        );
      }
      opTimes.push(performance.now() - t0);
    }
  })();
  const monitor = (async () => {
    await sleep(DURATION / 2);
    resourceSamples.push(...(await resources()));
  })();
  await Promise.all(
    vus.map(async (vu) => {
      await sleep(Math.random() * THINK[1]); // stagger arrival
      while (performance.now() < end) {
        const [, name, fn] = pick();
        const t0 = performance.now();
        try {
          await fn(vu, m);
          if (name !== "confirmar") vu.record(name, performance.now() - t0);
        } catch (e) {
          vu.record(
            name,
            performance.now() - t0,
            e.name === "TimeoutError" ? "timeout" : e.message,
          );
        }
        await think();
      }
    }),
  );
  await operatorLoop;
  await monitor;
  await sleep(1500); // let the last Realtime events arrive
  const delivered = vus.map((v) => v.events);
  await Promise.all(vus.map((v) => v.client.removeAllChannels()));
  await call(operator, "transition_live", {
    p_meeting: m.id,
    p_version: live.version,
    p_request: randomUUID(),
    p_command: "close",
  }).catch(() => {});

  const all = [...samples.values()].flat();
  const totalErrors = [...errors.values()].reduce((a, b) => a + b, 0);
  return {
    users: n,
    durationS: DURATION / 1000,
    requests: all.length,
    rps: Math.round((all.length / (DURATION / 1000)) * 10) / 10,
    errors: totalErrors,
    overall: stats(all),
    byAction: Object.fromEntries([...samples].map(([k, v]) => [k, stats(v)])),
    errorDetail: Object.fromEntries(errors),
    realtime: {
      subscribed: subscribed.filter(Boolean).length,
      subscribeAllMs: Math.round(subMs),
      advances,
      expectedEventsPerUser: advances,
      usersWithAllEvents: delivered.filter((d) => d >= advances).length,
      minEvents: Math.min(...delivered),
      latency: stats(rtLatency),
    },
    operator: stats(opTimes),
    resources: resourceSamples,
  };
}

const results = [];
for (const n of STEPS) {
  console.error(`\n== ${n} usuarios simultáneos, ${DURATION / 1000} s ==`);
  const r = await step(n);
  results.push(r);
  console.error(
    `requests ${r.requests} (${r.rps}/s) errores ${r.errors} p50 ${r.overall.p50} ms p95 ${r.overall.p95} ms max ${r.overall.max} ms | realtime ${r.realtime.subscribed}/${n} suscriptos, ${r.realtime.usersWithAllEvents}/${n} recibieron ${r.realtime.advances} avances, p95 ${r.realtime.latency.p95} ms`,
  );
  for (const [k, v] of Object.entries(r.byAction))
    console.error(
      `  ${k.padEnd(24)} n=${v.n} p50=${v.p50} p95=${v.p95} max=${v.max}`,
    );
  for (const [k, v] of Object.entries(r.errorDetail))
    console.error(`  ERROR ${v}× ${k}`);
  r.resources.forEach((l) => console.error(`  recurso ${l}`));
  await sleep(3000);
}
console.log(
  JSON.stringify(
    {
      app: APP,
      think: THINK,
      advanceMs: ADVANCE_MS,
      at: new Date().toISOString(),
      results,
    },
    null,
    2,
  ),
);
process.exit(0);
