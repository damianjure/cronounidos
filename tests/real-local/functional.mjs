// Run explicitly; excluded from unit tests. All writes use a new fictitious org.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { world, block, waitUntil } from "./support.mjs";
const w = await world();
const { rpc, denied, users: U, sql, org } = w;
const passed = [];
try {
  const metadata = {
    title: "Regresion funcional ficticia",
    date: "2029-10-01",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const blocks = [
    block("Con partes", {
      durationSeconds: 120,
      parts: [
        {
          clientKey: randomUUID(),
          title: "Parte uno",
          personId: U.musicCollab.person,
          durationSeconds: 60,
          note: "Parte privada ficticia",
          areaNotes: {},
        },
        {
          clientKey: randomUUID(),
          title: "Parte dos",
          personId: null,
          durationSeconds: 60,
          note: "",
          areaNotes: {},
        },
      ],
    }),
    block("Final"),
  ];
  let draft = await rpc("admin", "create_editor_meeting", {
    p_org: org,
    p_metadata: metadata,
    p_template: null,
  });
  const meeting = draft.meetingId;
  const saveArgs = () => ({
    p_meeting: meeting,
    p_expected_version: draft.version,
    p_metadata: metadata,
    p_blocks: blocks,
  });
  draft = await rpc("admin", "save_editor_snapshot", saveArgs());
  for (const name of [
    "reader",
    "pending",
    "foreign",
    "musicViewer",
    "mmViewer",
  ])
    await denied(name, "publish_editor_snapshot", saveArgs());
  for (const [name, status] of [
    ["reader", "confirmed"],
    ["mmCollab", "unavailable"],
  ]) {
    const id = await rpc("admin", "add_block_participant", {
      p_meeting: meeting,
      p_block_key: blocks[0].clientKey,
      p_person: U[name].person,
      p_group: null,
      p_function: "Participacion ficticia",
    });
    await rpc("admin", "confirm_participant", {
      p_participant: id,
      p_status: status,
      p_note: null,
      p_expected_version: 1,
    });
  }
  draft = await rpc("admin", "publish_editor_snapshot", saveArgs());
  passed.push(
    "editor: authorized publication, denied reader/pending/foreign/viewer writes",
  );
  const song = await rpc("musicCollab", "add_library_song", {
    p_org: org,
    p_title: "Cancion ficticia",
    p_artist: "Autor ficticio",
    p_tag: "music",
  });
  await rpc("musicCollab", "save_song_private", {
    p_org: org,
    p_song: song,
    p_chords: "C G",
    p_notes: "Nota musical privada ficticia",
  });
  await rpc("musicCollab", "save_repertoire", {
    p_meeting: meeting,
    p_items: [{ songId: song, blockKey: blocks[0].clientKey }],
    p_playlist: null,
    p_expected_version: 0,
  });
  for (const name of ["musicResp", "musicCollab", "musicViewer"])
    assert.equal(
      (await rpc(name, "get_repertoire", { p_meeting: meeting })).scope,
      "music",
    );
  for (const name of ["mmResp", "mmCollab", "mmViewer"]) {
    const view = await rpc(name, "get_repertoire", { p_meeting: meeting });
    assert.equal(view.scope, "multimedia");
    assert.ok(!JSON.stringify(view).includes("Nota musical privada ficticia"));
    await rpc(name, "get_material", { p_meeting: meeting });
  }
  for (const name of ["pending", "foreign", "anon"]) {
    await denied(name, "get_repertoire", { p_meeting: meeting });
    await denied(name, "get_material", { p_meeting: meeting });
  }
  for (const name of [
    "prod",
    "musicResp",
    "musicCollab",
    "musicViewer",
    "mmViewer",
    "reader",
  ])
    await denied(name, "save_member_access", {
      p_org: org,
      p_user: U[name].id,
      p_person: null,
      p_special: "admin",
      p_areas: [],
    });
  const material = (
    await rpc("mmCollab", "get_material", { p_meeting: meeting })
  ).blocks[0];
  const prepared = {
    p_meeting: meeting,
    p_block: blocks[0].clientKey,
    p_expected_content: material.contentVersion,
  };
  await denied("mmViewer", "mark_material_prepared", prepared);
  await rpc("mmCollab", "mark_material_prepared", prepared);
  passed.push(
    "area roles: all-area music/material reads, private fields filtered, viewer writes and privilege escalation denied",
  );
  const ready = await rpc("prod", "get_live_snapshot", { p_meeting: meeting });
  const reader = await rpc("reader", "get_live_snapshot", {
    p_meeting: meeting,
  });
  assert.equal(reader.canOperate, false);
  assert.ok(!JSON.stringify(reader).includes("Parte privada ficticia"));
  const command = (s, p_command, p_request = randomUUID()) => ({
    p_meeting: meeting,
    p_version: s.version,
    p_request,
    p_command,
  });
  for (const name of ["reader", "pending", "foreign", "musicViewer", "anon"])
    await denied(name, "transition_live", command(ready, "start"));
  const request = randomUUID();
  let live = await rpc(
    "prod",
    "transition_live",
    command(ready, "start", request),
  );
  assert.equal(live.blocks[0].actualStart, live.startedAt);
  assert.equal(
    (await rpc("prod", "transition_live", command(ready, "start", request)))
      .version,
    live.version,
  );
  const stale = await U.prod.client.rpc(
    "transition_live",
    command(ready, "next"),
  );
  assert.ok(stale.error?.message.includes("version conflict"));
  const frozen = {
    p_meeting: meeting,
    p_expected_version: draft.version,
    p_metadata: metadata,
    p_blocks: blocks.map((b) => ({ ...b, name: "Solo borrador" })),
  };
  const saved = await rpc("admin", "save_editor_snapshot", frozen);
  assert.equal(
    (await rpc("prod", "get_live_snapshot", { p_meeting: meeting })).blocks[0]
      .name,
    "Con partes",
  );
  await denied("admin", "publish_editor_snapshot", {
    ...frozen,
    p_expected_version: saved.version,
  });
  await denied("admin", "cancel_editor_meeting", {
    p_meeting: meeting,
    p_expected_version: saved.version,
  });
  passed.push(
    "live: authorization, real instants, idempotent start, stale command and publication/cancellation lock",
  );
  await denied("prod", "hand_over_live_control", {
    p_meeting: meeting,
    p_to: U.reader.id,
  });
  await rpc("prod", "hand_over_live_control", {
    p_meeting: meeting,
    p_to: U.admin.id,
  });
  await denied("prod", "transition_live", command(live, "finish_block"));
  live = await rpc("admin", "transition_live", command(live, "next_part"));
  assert.equal(live.activePartId, live.blocks[0].parts[1].id);
  live = await rpc("admin", "transition_live", command(live, "next_part"));
  assert.equal(live.activeBlockId, live.blocks[1].id);
  assert.equal(live.blocks[0].actualEnd, live.blocks[1].actualStart);
  live = await rpc("admin", "transition_live", command(live, "finish_block"));
  assert.equal(live.activeBlockId, null);
  live = await rpc("admin", "transition_live", command(live, "close"));
  assert.equal(live.status, "finished");
  assert.ok(live.closedAt);
  const publicNow = await w.make().rpc("public_now", { p_meeting: meeting });
  assert.equal(publicNow.error, null);
  assert.ok(!JSON.stringify(publicNow.data).includes("privada"));
  passed.push(
    "live: authorized control handover, sequential parts/blocks, explicit close and public privacy",
  );
  sql(readFileSync("scripts/check-scheduler.sql", "utf8"));
  sql("select private.dispatch_due_feedback()");
  assert.equal(
    sql(
      `select count(*) from private.feedback_requests where meeting_id='${meeting}'`,
    ),
    "0",
  );
  assert.equal(
    sql(
      `select count(*) from private.live_participants where meeting_id='${meeting}' and person_id='${U.mmCollab.person}'`,
    ),
    "0",
  );
  assert.equal(
    sql(
      `select count(*) from private.live_participants where meeting_id='${meeting}' and person_id='${U.musicCollab.person}'`,
    ),
    "1",
  );
  // Age only this synthetic fixture; no wall clock change, no ten-minute sleep.
  sql(
    `update public.meeting_live_state set started_at=clock_timestamp()-interval '12 minutes',closed_at=clock_timestamp()-interval '11 minutes' where meeting_id='${meeting}'`,
  );
  const since = sql("select clock_timestamp()");
  await waitUntil(
    () =>
      Number(
        sql(
          `select count(*) from private.feedback_requests where meeting_id='${meeting}'`,
        ),
      ) > 0,
  );
  assert.ok(
    Number(
      sql(
        `select count(*) from cron.job_run_details d join cron.job j on j.jobid=d.jobid where j.jobname='crono-unidos-feedback-dispatch' and d.status='succeeded' and d.start_time>='${since}'::timestamptz`,
      ),
    ) > 0,
  );
  const total = sql(
    `select count(*) from private.feedback_requests where meeting_id='${meeting}'`,
  );
  sql("select private.dispatch_due_feedback()");
  assert.equal(
    sql(
      `select count(*) from private.feedback_requests where meeting_id='${meeting}'`,
    ),
    total,
  );
  passed.push(
    "scheduler: real pg_cron succeeded, no requests before +10m, aged fixture dispatched idempotently; named part included and declined participant excluded",
  );
  const requests = await rpc("reader", "my_feedback_requests", { p_org: org });
  assert.equal(requests.length, 1);
  assert.ok(!("comment" in requests[0]));
  const answer = {
    p_request: requests[0].id,
    p_category: "problem",
    p_comment: "Comentario privado ficticio",
  };
  await denied("musicCollab", "submit_meeting_feedback", answer);
  await rpc("reader", "submit_meeting_feedback", answer);
  await rpc("reader", "submit_meeting_feedback", answer);
  await denied("reader", "submit_meeting_feedback", {
    ...answer,
    p_category: "suggestion",
  });
  for (const name of [
    "prod",
    "reader",
    "musicResp",
    "mmViewer",
    "pending",
    "foreign",
    "anon",
  ])
    await denied(name, "admin_meeting_feedback", {
      p_org: org,
      p_meeting: meeting,
    });
  assert.ok(
    JSON.stringify(
      await rpc("admin", "admin_meeting_feedback", {
        p_org: org,
        p_meeting: meeting,
      }),
    ).includes(answer.p_comment),
  );
  passed.push(
    "feedback: own-only submission, identical retry, conflicting retry rejected, private text only through admin RPC",
  );
  for (const name of ["admin", "prod", "reader", "anon"])
    await denied(name, "claim_feedback_emails", {
      p_sender: "audit@example.invalid",
      p_origin: "http://127.0.0.1:3158",
      p_limit: 5,
    });
  assert.equal(
    sql(
      "select count(*) from vault.secrets where name='crono_unidos_feedback_worker_url'",
    ),
    "0",
  );
  assert.equal(sql("select private.kick_feedback_email_worker() is null"), "t");
  const jobs = await w.machine.rpc("claim_feedback_emails", {
    p_sender: "audit@example.invalid",
    p_origin: "http://127.0.0.1:3158",
    p_limit: 5,
  });
  assert.equal(jobs.error, null);
  assert.ok(jobs.data.length > 0);
  for (const job of jobs.data)
    assert.ok(job.recipient.endsWith("@cronounidos.invalid"));
  const one = jobs.data[0];
  const ack = {
    p_request: one.requestId,
    p_lease: one.leaseToken,
    p_outcome: "accepted",
    p_message_id: "provider-ficticio",
  };
  assert.ok(
    (
      await w.machine.rpc("finish_feedback_email", {
        ...ack,
        p_lease: randomUUID(),
      })
    ).error,
  );
  assert.equal((await w.machine.rpc("finish_feedback_email", ack)).error, null);
  assert.equal((await w.machine.rpc("finish_feedback_email", ack)).error, null);
  assert.equal(
    sql(
      `select status from private.feedback_email_outbox where request_id='${one.requestId}'`,
    ),
    "accepted",
  );
  assert.equal(
    (
      await w.machine.rpc("claim_feedback_emails", {
        p_sender: "audit@example.invalid",
        p_origin: "http://127.0.0.1:3158",
        p_limit: 5,
      })
    ).data.length,
    0,
  );
  passed.push(
    "email queue: browser roles denied, no configured remote dispatch, service lease/stale ACK/idempotent ACK; provider outcome simulated, no email sent",
  );
  console.log(JSON.stringify({ fixture: w.tag, passed }, null, 2));
} finally {
  await w.close();
}
