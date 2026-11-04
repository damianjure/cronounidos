// Concurrent writes on ONE meeting through PostgREST with real roles and RLS.
// Answers: which write wins, whether one blocks another, deadlocks, timeouts.
//
//   ROUNDS=20 node scripts/load/concurrency.mjs > /tmp/concurrency.json
import { randomUUID } from "node:crypto";
import {
  ROLE,
  block,
  call,
  ensureFixture,
  localStack,
  meta,
  mintToken,
  psql,
  psqlAsync,
  publishedMeeting,
  rpcClient,
  stats,
} from "./lib.mjs";

const ROUNDS = Number(process.env.ROUNDS ?? 20);
const stack = localStack();
const fx = await ensureFixture(stack, 10);
const as = (i) => rpcClient(stack, mintToken(stack, fx.users[i]));
const admin = as(ROLE.admin);
const [op1, op2] = ROLE.operators.map(as);
const planners = ROLE.planners.map(as);
const memberUsers = fx.users.slice(ROLE.firstMember, ROLE.firstMember + 3);
const members = memberUsers.map((u) => as(u.i));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const deadlocks = () =>
  Number(
    psql(
      stack,
      "select deadlocks from pg_stat_database where datname='postgres'",
    ),
  );
const out = {};

// Fires every call in the same tick; returns outcome and latency per caller.
async function race(fns) {
  return Promise.all(
    fns.map(async (fn, i) => {
      const t0 = performance.now();
      const { data, error } = await fn();
      return {
        i,
        ok: !error,
        ms: Math.round(performance.now() - t0),
        error: error?.message,
        code: error?.code,
        data,
      };
    }),
  );
}
const tally = (list) =>
  list.reduce((acc, r) => {
    const k = r.ok ? "ok" : `${r.code} ${r.error}`;
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});

const dl0 = deadlocks();
const title = "Concurrencia ficticia";
const s = await publishedMeeting(stack, fx, admin, title, 60, memberUsers);
const M = s.meetingId;
const assignment = (u) =>
  JSON.parse(
    psql(
      stack,
      `select json_build_object('id',id,'status',status,'respondedAt',responded_at) from public.assignments where meeting_id='${M}' and person_id='${u.personId}'`,
    ),
  );

// C1: three planners save the SAME draft version at once.
{
  const rounds = [];
  for (let r = 0; r < ROUNDS; r++) {
    const base = await call(planners[0], "get_editor_snapshot", {
      p_meeting: M,
    });
    const res = await race(
      planners.map(
        (p, k) => () =>
          p.rpc("save_editor_snapshot", {
            p_meeting: M,
            p_expected_version: base.version,
            p_metadata: base.metadata,
            p_blocks: [
              ...base.blocks,
              block(`Planificador ${k + 1} ronda ${r + 1}`),
            ],
          }),
      ),
    );
    const after = await call(planners[0], "get_editor_snapshot", {
      p_meeting: M,
    });
    const winner = res.find((x) => x.ok);
    rounds.push({
      winner: winner?.i,
      winners: res.filter((x) => x.ok).length,
      versionDelta: after.version - base.version,
      keptWinnerBlock:
        after.blocks.at(-1)?.name ===
        `Planificador ${(winner?.i ?? -1) + 1} ronda ${r + 1}`,
      res,
    });
  }
  out.C1_tres_planificadores_mismo_borrador = {
    rounds: ROUNDS,
    exactlyOneWinnerEveryRound: rounds.every(
      (x) => x.winners === 1 && x.versionDelta === 1 && x.keptWinnerBlock,
    ),
    winsByPlanner: [0, 1, 2].map(
      (k) => rounds.filter((x) => x.winner === k).length,
    ),
    outcomes: tally(rounds.flatMap((x) => x.res)),
    winnerMs: stats(
      rounds.flatMap((x) => x.res.filter((y) => y.ok).map((y) => y.ms)),
    ),
    loserMs: stats(
      rounds.flatMap((x) => x.res.filter((y) => !y.ok).map((y) => y.ms)),
    ),
  };
}

// C2: save draft vs publish by two planners at once.
{
  const all = [];
  let publishWins = 0;
  for (let r = 0; r < ROUNDS; r++) {
    const base = await call(planners[0], "get_editor_snapshot", {
      p_meeting: M,
    });
    const args = (k) => ({
      p_meeting: M,
      p_expected_version: base.version,
      p_metadata: base.metadata,
      p_blocks: [...base.blocks, block(`Guardar o publicar ${k} ${r}`)],
    });
    const res = await race([
      () => planners[0].rpc("save_editor_snapshot", args(1)),
      () => planners[1].rpc("publish_editor_snapshot", args(2)),
    ]);
    if (res[1].ok) publishWins++;
    all.push(...res);
  }
  out.C2_guardar_vs_publicar = {
    rounds: ROUNDS,
    publishWins,
    saveWins: all.filter((x) => x.i === 0 && x.ok).length,
    outcomes: tally(all),
  };
}

// C3: three different members confirm at once; then one person from two devices.
{
  const all = [];
  for (let r = 0; r < ROUNDS; r++) {
    const status = r % 2 ? "pending" : "confirmed";
    all.push(
      ...(await race(
        memberUsers.map(
          (u, k) => () =>
            members[k].rpc("respond_assignments", {
              p_meeting: M,
              p_person: u.personId,
              p_status: status,
              p_expected: [assignment(u)],
            }),
        ),
      )),
    );
  }
  const twoDevices = [];
  for (let r = 0; r < ROUNDS; r++) {
    const u = memberUsers[0];
    // Start each round from "pending" so both devices send a real change.
    await call(members[0], "respond_assignments", {
      p_meeting: M,
      p_person: u.personId,
      p_status: "pending",
      p_expected: [assignment(u)],
    });
    const exp = [assignment(u)];
    twoDevices.push(
      ...(await race(
        ["confirmed", "unavailable"].map(
          (st) => () =>
            members[0].rpc("respond_assignments", {
              p_meeting: M,
              p_person: u.personId,
              p_status: st,
              p_expected: exp,
            }),
        ),
      )),
    );
  }
  out.C3_confirmaciones = {
    tresPersonasDistintas: {
      calls: all.length,
      outcomes: tally(all),
      ms: stats(all.map((x) => x.ms)),
    },
    mismaPersonaDosDispositivos: {
      calls: twoDevices.length,
      outcomes: tally(twoDevices),
      ms: stats(twoDevices.map((x) => x.ms)),
    },
  };
}

// C4: the operator starts the live meeting while a planner has the editor open.
{
  const before = await call(planners[0], "get_editor_snapshot", {
    p_meeting: M,
  });
  const started = await call(op1, "transition_live", {
    p_meeting: M,
    p_version: 0,
    p_request: randomUUID(),
    p_command: "start",
  });
  const save = await planners[0].rpc("save_editor_snapshot", {
    p_meeting: M,
    p_expected_version: before.version,
    p_metadata: before.metadata,
    p_blocks: [...before.blocks, block("Cambio después de iniciar")],
  });
  out.C4_operador_inicia_con_editor_abierto = {
    plannerSaveAfterStart: save.error
      ? `${save.error.code} ${save.error.message}`
      : "ok",
    liveVersion: started.version,
  };
}

// C5: two operators press "next" at once.
{
  const all = [];
  for (let r = 0; r < 3; r++) {
    const live = await call(op1, "get_live_snapshot", { p_meeting: M });
    all.push(
      ...(await race(
        [op1, op2].map(
          (o) => () =>
            o.rpc("transition_live", {
              p_meeting: M,
              p_version: live.version,
              p_request: randomUUID(),
              p_command: "next",
            }),
        ),
      )),
    );
  }
  out.C5_dos_operadores_siguiente = { outcomes: tally(all) };
}

// C6: high contention mix on the same meeting: 3 planners, 3 members,
// 2 operators and 10 readers in the same tick. Looks for deadlocks/timeouts.
{
  const all = [];
  const readers = [];
  for (let r = 0; r < ROUNDS; r++) {
    const base = await call(planners[0], "get_editor_snapshot", {
      p_meeting: M,
    });
    const live = await call(op1, "get_live_snapshot", { p_meeting: M });
    const writes = [
      ...planners.map(
        (p, k) => () =>
          p.rpc("save_editor_snapshot", {
            p_meeting: M,
            p_expected_version: base.version,
            p_metadata: base.metadata,
            p_blocks: [...base.blocks, block(`Mezcla ${k} ${r}`)],
          }),
      ),
      ...memberUsers.map(
        (u, k) => () =>
          members[k].rpc("respond_assignments", {
            p_meeting: M,
            p_person: u.personId,
            p_status: r % 2 ? "pending" : "confirmed",
            p_expected: [assignment(u)],
          }),
      ),
      ...[op1, op2].map(
        (o) => () =>
          o.rpc("transition_live", {
            p_meeting: M,
            p_version: live.version,
            p_request: randomUUID(),
            p_command: "next",
          }),
      ),
    ];
    const reads = Array.from(
      { length: 10 },
      (_, k) => () => members[k % 3].rpc("get_live_snapshot", { p_meeting: M }),
    );
    const res = await race([...writes, ...reads]);
    all.push(...res.slice(0, writes.length));
    readers.push(...res.slice(writes.length));
  }
  out.C6_mezcla_alta_contencion = {
    rounds: ROUNDS,
    writes: all.length,
    outcomes: tally(all),
    writeMs: stats(all.map((x) => x.ms)),
    readerOutcomes: tally(readers),
    readerMs: stats(readers.map((x) => x.ms)),
  };
}

// C7: a transaction holds the meeting row lock longer than the 8 s limits.
for (const hold of [3, 12]) {
  const base = await call(planners[0], "get_editor_snapshot", { p_meeting: M });
  const live = await call(op1, "get_live_snapshot", { p_meeting: M });
  const holder = psqlAsync(
    stack,
    `begin; select 1 from public.meetings where id='${M}' for update; select pg_sleep(${hold}); commit;`,
  );
  await sleep(300);
  const res = await race([
    () =>
      planners[0].rpc("save_editor_snapshot", {
        p_meeting: M,
        p_expected_version: base.version,
        p_metadata: base.metadata,
        p_blocks: base.blocks,
      }),
    () =>
      members[0].rpc("respond_assignments", {
        p_meeting: M,
        p_person: memberUsers[0].personId,
        p_status: "confirmed",
        p_expected: [assignment(memberUsers[0])],
      }),
    () =>
      op1.rpc("transition_live", {
        p_meeting: M,
        p_version: live.version,
        p_request: randomUUID(),
        p_command: "next",
      }),
    () => members[1].rpc("get_live_snapshot", { p_meeting: M }),
    () =>
      fetch(`${stack.url}/rest/v1/rpc/public_agenda`, {
        method: "POST",
        headers: {
          apikey: stack.publishable,
          "content-type": "application/json",
        },
        body: JSON.stringify({ p_meeting: M }),
      }).then(async (r) =>
        r.ok
          ? { data: await r.json() }
          : { error: { code: String(r.status), message: await r.text() } },
      ),
  ]);
  await holder;
  const names = [
    "guardar_borrador",
    "confirmar",
    "operador_siguiente",
    "lectura_en_vivo",
    "agenda_publica_anonima",
  ];
  out[`C7_lock_retenido_${hold}s`] = Object.fromEntries(
    res.map((x) => [
      names[x.i],
      { ms: x.ms, result: x.ok ? "ok" : `${x.code} ${x.error}` },
    ]),
  );
}

await call(op1, "transition_live", {
  p_meeting: M,
  p_version: (await call(op1, "get_live_snapshot", { p_meeting: M })).version,
  p_request: randomUUID(),
  p_command: "close",
}).catch(() => {});
out.deadlocksDuranteLaPrueba = deadlocks() - dl0;
out.meetingId = M;
out.meta = meta(title);
console.log(JSON.stringify(out, null, 2));
process.exit(0);
