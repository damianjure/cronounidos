import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `92000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  team = id(200),
  role = id(210),
  ana = id(400),
  soon = id(300),
  later = id(301),
  week = id(302),
  pos1 = id(330),
  pos2 = id(331),
  pos3 = id(332),
  asg1 = id(500),
  asg2 = id(501),
  asg3 = id(502);
// Users: 1 admin, 3 planner, 4 Ana, 5 leader of the team, 6 leader of another team, 7 other org.
async function as(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
const kinds = async (user: number, kind: string) =>
  (
    await db.query<{
      assignment_id: string;
      payload_json: Record<string, string>;
    }>(
      `select assignment_id,payload_json from public.assignment_notifications where user_id='${id(user)}' and kind='${kind}' order by created_at`,
    )
  ).rows;
function meeting(meetingId: string, revisionId: string, offset: number) {
  return `insert into public.meetings(id,org_id,title,date,start_local_time) values('${meetingId}','${org}','Reunión +${offset}',current_date+${offset},'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${revisionId}','${org}','${meetingId}',1,'${id(3)}',now()+interval '${offset} days','Reunión +${offset}',current_date+${offset},'10:00');
update public.meeting_revisions set published_at=now() where id='${revisionId}';
update public.meetings set published_revision_id='${revisionId}',status='published' where id='${meetingId}';`;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Extras','extras-a'),('${otherOrg}','Otra','extras-b');
insert into auth.users(id) values ${[1, 3, 4, 5, 6, 7].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 3, 4, 5, 6].map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${otherOrg}','${id(7)}','approved');
insert into public.teams(id,org_id,name) values('${team}','${org}','Media'),('${id(201)}','${org}','Alabanza');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Cámaras');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${ana}');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(3)}','plan',null),('${org}','${id(5)}','assign','${team}'),('${org}','${id(6)}','assign','${id(201)}'),('${otherOrg}','${id(7)}','administer',null);
${meeting(soon, id(310), 2)}
${meeting(later, id(311), 6)}
${meeting(week, id(312), 9)}
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values('${pos1}','${org}','${soon}','${team}','${role}','critical'),('${pos2}','${org}','${later}','${team}','${role}','critical'),('${pos3}','${org}','${week}','${team}','${role}','critical');
insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${asg1}','${org}','${soon}','${pos1}','${ana}'),('${asg2}','${org}','${later}','${pos2}','${ana}'),('${asg3}','${org}','${week}','${pos3}','${ana}');`);
});
afterAll(async () => await db.close());
it("reminds pending assignments within three days, once", async () => {
  await db.exec("select private.send_assignment_reminders()");
  await db.exec("select private.send_assignment_reminders()");
  const reminders = await kinds(4, "reminder_pending");
  expect(reminders.map((r) => r.assignment_id)).toEqual([asg1]);
  expect(reminders[0].payload_json).toMatchObject({
    title: "Reunión +2",
    role: "Cámaras",
  });
  await expect(
    as(4, "select private.send_assignment_reminders()"),
  ).rejects.toThrow(/permission denied/);
});
it("a meeting that starts in less than 24 hours gets no new reminder (E18 T4)", async () => {
  const near = id(304),
    nearAsg = id(504);
  await db.exec(`${meeting(near, id(314), 0).replace("now()+interval '0 days'", "now()+interval '6 hours'")}
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values('${id(334)}','${org}','${near}','${team}','${role}','critical');
insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${nearAsg}','${org}','${near}','${id(334)}','${ana}');`);
  await db.exec("select private.send_assignment_reminders()");
  expect(
    (await kinds(4, "reminder_pending")).map((r) => r.assignment_id),
  ).toEqual([asg1]);
});
it("a confirmed assignment gets no reminder", async () => {
  const confirmed = id(503);
  await db.exec(`${meeting(id(303), id(313), 1)}
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values('${id(333)}','${org}','${id(303)}','${team}','${role}','critical');
insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${confirmed}','${org}','${id(303)}','${id(333)}','${ana}');`);
  await as(4, `select public.confirm_assignment('${confirmed}','confirmed')`);
  await db.exec("select private.send_assignment_reminders()");
  expect(
    (await kinds(4, "reminder_pending")).map((r) => r.assignment_id),
  ).toEqual([asg1]);
});
it("planning hears when someone answers they cannot serve; the person does not", async () => {
  await as(
    4,
    `select public.confirm_assignment('${asg1}','unavailable','Viajo ese día')`,
  );
  for (const user of [1, 3, 5]) {
    const rows = await kinds(user, "planner_unavailable_response");
    expect(rows.map((r) => r.assignment_id)).toEqual([asg1]);
    expect(rows[0].payload_json).toMatchObject({
      person: "Ana Ficticia",
      role: "Cámaras",
      title: "Reunión +2",
      reason: "Viajo ese día",
    });
  }
  for (const user of [4, 6, 7])
    expect(await kinds(user, "planner_unavailable_response")).toEqual([]);
});
it("declining with a reason over 300 characters is refused and leaves the assignment untouched", async () => {
  await expect(
    as(
      4,
      `select public.confirm_assignment('${asg2}','unavailable','${"x".repeat(301)}')`,
    ),
  ).rejects.toThrow(/Reason too long/);
  const status = await db.query<{ status: string }>(
    `select status from public.assignments where id='${asg2}'`,
  );
  expect(status.rows[0].status).not.toBe("unavailable");
});
it("a short reason (under the old 3-character minimum) and exactly 300 characters are accepted", async () => {
  await as(4, `select public.confirm_assignment('${asg2}','unavailable','No')`);
  await as(4, `select public.confirm_assignment('${asg2}','confirmed')`);
  await as(
    4,
    `select public.confirm_assignment('${asg2}','unavailable','${"x".repeat(300)}')`,
  );
  const stored = await db.query<{ n: number }>(
    `select char_length(reason) n from private.assignment_decline_reasons where assignment_id='${asg2}' order by at,id`,
  );
  expect(stored.rows.map((r) => r.n)).toEqual([2, 300]);
});
it("declining without a reason (null, blank or omitted) works, keeps a history row and notifies planners without a reason", async () => {
  for (const sql of [
    `select public.confirm_assignment('${asg2}','unavailable',null)`,
    `select public.confirm_assignment('${asg2}','unavailable','   ')`,
    `select public.confirm_assignment('${asg2}','unavailable')`,
  ]) {
    await as(4, `select public.confirm_assignment('${asg2}','confirmed')`);
    await as(4, sql);
    const status = await db.query<{ status: string }>(
      `select status from public.assignments where id='${asg2}'`,
    );
    expect(status.rows[0].status).toBe("unavailable");
  }
  const stored = await db.query<{ reason: string | null }>(
    `select reason from private.assignment_decline_reasons where assignment_id='${asg2}' and reason is null`,
  );
  expect(stored.rows).toHaveLength(3);
  const rows = await kinds(1, "planner_unavailable_response");
  const mine = rows.filter((r) => r.assignment_id === asg2);
  // The three reasonless declines add notices with no "reason" key at all.
  expect(
    mine.filter((r) => !("reason" in (r.payload_json as object))),
  ).toHaveLength(3);
});
it("the reason is private: not readable through tables and kept when the person confirms again", async () => {
  await expect(
    as(1, "select * from private.assignment_decline_reasons"),
  ).rejects.toThrow();
  const stored = await db.query<{ reason: string }>(
    `select reason from private.assignment_decline_reasons where assignment_id='${asg1}'`,
  );
  expect(stored.rows[0].reason).toBe("Viajo ese día");
  await as(4, `select public.confirm_assignment('${asg1}','confirmed')`);
  const after = await db.query<{ reason: string }>(
    `select reason from private.assignment_decline_reasons where assignment_id='${asg1}'`,
  );
  expect(after.rows.map((r) => r.reason)).toEqual(["Viajo ese día"]);
});
it("planning hears when someone marks a day they are already assigned on", async () => {
  await as(
    4,
    `select public.add_unavailability('${ana}',current_date+9,current_date+10,'Viaje')`,
  );
  await as(
    4,
    `select public.add_unavailability('${ana}',current_date+30,current_date+31,null)`,
  );
  for (const user of [1, 3, 5]) {
    const rows = await kinds(user, "planner_unavailability_conflict");
    expect(rows.map((r) => r.assignment_id)).toEqual([asg3]);
    expect(JSON.stringify(rows)).not.toContain("Viaje");
  }
  expect(await kinds(4, "planner_unavailability_conflict")).toEqual([]);
  expect(await kinds(6, "planner_unavailability_conflict")).toEqual([]);
  // A second overlapping range does not repeat an unread notice.
  await as(
    4,
    `select public.add_unavailability('${ana}',current_date+9,current_date+9,null)`,
  );
  expect(await kinds(3, "planner_unavailability_conflict")).toHaveLength(1);
});
it("planning notices are private to each planner", async () => {
  expect(
    (
      await as(
        4,
        "select count(*)::int n from public.assignment_notifications where kind::text like 'planner_%'",
      )
    ).rows,
  ).toEqual([{ n: 0 }]);
});
it("the confirmations list carries the current decline reason for the person, and drops it on a new answer", async () => {
  type Row = { id: string; status: string; declineReason: string | null };
  const read = async (user: number) =>
    (
      (
        await as(
          user,
          `select public.get_meeting_confirmations('${later}') as r`,
        )
      ).rows[0] as { r: { assignments: Row[] } }
    ).r.assignments.find((a) => a.id === asg2)!;
  await as(
    4,
    `select public.confirm_assignment('${asg2}','unavailable','Operación el sábado')`,
  );
  for (const user of [4])
    expect(await read(user)).toMatchObject({
      status: "unavailable",
      declineReason: "Operación el sábado",
    });
  await as(4, `select public.confirm_assignment('${asg2}','confirmed')`);
  expect(await read(4)).toMatchObject({
    status: "confirmed",
    declineReason: null,
  });
});
it("each decline keeps its own reason in the history, and only the latest shows as current", async () => {
  type Ev = { status: string | null; reason?: string | null };
  type Row = {
    id: string;
    status: string;
    declineReason: string | null;
    history: Ev[];
  };
  const read = async () =>
    (
      (await as(4, `select public.get_meeting_confirmations('${later}') as r`))
        .rows[0] as { r: { assignments: Row[] } }
    ).r.assignments.find((a) => a.id === asg2)!;
  await as(
    4,
    `select public.confirm_assignment('${asg2}','unavailable','Primer motivo')`,
  );
  await as(4, `select public.confirm_assignment('${asg2}','confirmed')`);
  await as(
    4,
    `select public.confirm_assignment('${asg2}','unavailable','Segundo motivo')`,
  );
  const row = await read();
  expect(row.declineReason).toBe("Segundo motivo");
  expect(
    row.history
      .filter((e) => e.status === "unavailable")
      .map((e) => e.reason)
      .slice(-2),
  ).toEqual(["Primer motivo", "Segundo motivo"]);
  expect(
    row.history
      .filter((e) => e.status !== "unavailable")
      .every((e) => !e.reason),
  ).toBe(true);
  // Answering "unavailable" again without a status change edits the current reason.
  await as(
    4,
    `select public.confirm_assignment('${asg2}','unavailable','Motivo corregido')`,
  );
  const edited = await read();
  expect(edited.declineReason).toBe("Motivo corregido");
  expect(
    edited.history
      .filter((e) => e.status === "unavailable")
      .map((e) => e.reason)
      .slice(-2),
  ).toEqual(["Primer motivo", "Motivo corregido"]);
});
it("answering unavailable again on an assignment with no reason row still stores the reason", async () => {
  await as(
    4,
    `select public.confirm_assignment('${asg2}','unavailable','Motivo inicial')`,
  );
  // Simulates an assignment declined before reasons were required.
  await db.exec(
    `delete from private.assignment_decline_reasons where assignment_id='${asg2}'`,
  );
  await as(
    4,
    `select public.confirm_assignment('${asg2}','unavailable','Motivo nuevo')`,
  );
  const stored = await db.query<{ reason: string }>(
    `select reason from private.assignment_decline_reasons where assignment_id='${asg2}'`,
  );
  expect(stored.rows.map((r) => r.reason)).toEqual(["Motivo nuevo"]);
});
describe("get_agenda_relevance", () => {
  const m = id(600);
  const rev = id(610);
  const key = (n: number) => id(620 + n);
  const blockId = (n: number) => id(630 + n);
  type Fact = { blockKey: string; mine: boolean; teamIds: string[] };
  const facts = async (user: number | null) =>
    (
      (await as(user, `select public.get_agenda_relevance('${m}') as r`))
        .rows[0] as { r: Fact[] }
    ).r;
  beforeAll(async () => {
    await db.exec(`${meeting(m, rev, 20)}
set session_replication_role=replica;
${[1, 2, 3, 4, 5]
  .map(
    (n) =>
      `insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key,team_id) values('${blockId(n)}','${org}','${rev}',${n},'B${n}',60,'${key(n)}',${n === 2 ? `'${team}'` : n === 3 ? `'${id(201)}'` : "null"});`,
  )
  .join("\n")}
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,status,replaced_by_id) values
 ('${id(640)}','${org}','${m}','${blockId(1)}','${ana}','${team}','pending',null),
 ('${id(641)}','${org}','${m}','${blockId(4)}','${ana}','${team}','unavailable',null),
 ('${id(643)}','${org}','${m}','${blockId(5)}','${ana}','${team}','pending',null);
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,status) values('${id(642)}','${org}','${m}','${blockId(5)}','${ana}','${team}','pending');
update public.assignments set replaced_by_id='${id(642)}' where id='${id(643)}';
set session_replication_role=origin;
insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(4)}','read_agenda') on conflict do nothing;`);
  });
  it("marks only current own work as mine and lists the teams involved, per block in order", async () => {
    const r = await facts(4);
    expect(r.map((f) => f.blockKey)).toEqual([1, 2, 3, 4, 5].map(key));
    expect(r.map((f) => f.mine)).toEqual([true, false, false, false, true]);
    expect(r[0].teamIds).toEqual([team]);
    expect(r[1].teamIds).toEqual([team]);
    expect(r[2].teamIds).toEqual([id(201)]);
    // The rejected assignment contributes neither «mine» nor its team.
    expect(r[3].teamIds).toEqual([]);
  });
  it("never says anything is mine to someone without a linked person", async () => {
    await db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(5)}','read_agenda') on conflict do nothing`,
    );
    expect((await facts(5)).every((f) => !f.mine)).toBe(true);
  });
  it("is refused to anon and to another organization", async () => {
    await expect(facts(null)).rejects.toThrow();
    await expect(facts(7)).rejects.toThrow(/Forbidden/);
  });
});

it("answering «No puedo» again without a reason keeps the reason already given", async () => {
  await as(
    4,
    `select public.confirm_assignment('${asg2}','unavailable','Operación el sábado')`,
  );
  await as(4, `select public.confirm_assignment('${asg2}','unavailable')`);
  const stored = await db.query<{ reason: string | null }>(
    `select reason from private.assignment_decline_reasons where assignment_id='${asg2}' order by at desc,id desc limit 1`,
  );
  expect(stored.rows[0].reason).toBe("Operación el sábado");
});
it("a decline without reason reads as null in the list and the history; anon cannot answer or read reasons", async () => {
  await as(4, `select public.confirm_assignment('${asg2}','confirmed')`);
  await as(4, `select public.confirm_assignment('${asg2}','unavailable')`);
  const r = (
    (await as(4, `select public.get_meeting_confirmations('${later}') as r`))
      .rows[0] as {
      r: {
        assignments: {
          id: string;
          declineReason: string | null;
          history: { status: string | null; reason?: string | null }[];
        }[];
      };
    }
  ).r.assignments.find((a) => a.id === asg2)!;
  expect(r.declineReason).toBeNull();
  expect(
    r.history.filter((e) => e.status === "unavailable").at(-1)?.reason ?? null,
  ).toBeNull();
  await db.exec("set role anon");
  try {
    await expect(
      db.query(`select public.confirm_assignment('${asg2}','unavailable')`),
    ).rejects.toThrow();
    await expect(
      db.query("select * from private.assignment_decline_reasons"),
    ).rejects.toThrow();
  } finally {
    await db.exec("reset role");
  }
});

// F2-14: the daily reminder counts «today» in Buenos Aires (UTC-3), like its
// sister functions, not in UTC. 22:00 on 8/12 there is already 9/12 in UTC.
describe("reminders use the Buenos Aires day (F2-14)", () => {
  const AT_22_ART = "2026-12-09T01:00:00Z"; // 22:00 of 2026-12-08 in Buenos Aires
  // Estos casos usan fechas fijas (8–12/12/2026) y los tests anteriores del
  // archivo cargan indisponibilidad de la misma persona con fechas relativas a
  // `current_date`. Cuando `current_date+9` caía en una de esas fechas fijas, el
  // trigger de disponibilidad rechazaba el fixture («Person unavailable»): una
  // bomba de tiempo que dependía del día en que se corriera la suite. El bloque
  // limpia lo heredado: acá se prueba el recordatorio, no la disponibilidad.
  beforeEach(async () => {
    await db.exec(
      `delete from public.person_unavailability where org_id='${org}' and person_id='${ana}'`,
    );
  });
  const fixed = (n: number, date: string) => {
    const m = id(600 + n),
      rev = id(610 + n),
      pos = id(620 + n),
      asg = id(630 + n);
    return {
      asg,
      sql: `insert into public.meetings(id,org_id,title,date,start_local_time) values('${m}','${org}','Fija ${date}','${date}','10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${m}',1,'${id(3)}','${date}T13:00:00Z','Fija ${date}','${date}','10:00');
update public.meeting_revisions set published_at=now() where id='${rev}';
update public.meetings set published_revision_id='${rev}',status='published' where id='${m}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values('${pos}','${org}','${m}','${team}','${role}','critical');
insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${asg}','${org}','${m}','${pos}','${ana}');`,
    };
  };
  it("reminds up to three Buenos Aires days ahead and not four", async () => {
    const edge = fixed(2, "2026-12-11"); // ART today + 3: still inside
    const far = fixed(3, "2026-12-12"); // ART today + 4: outside (UTC would include it)
    await db.exec(edge.sql + far.sql);
    await db.exec(`select private.send_assignment_reminders('${AT_22_ART}')`);
    const got = (await kinds(4, "reminder_pending")).map(
      (r) => r.assignment_id,
    );
    expect(got).toContain(edge.asg);
    expect(got).not.toContain(far.asg);
  });
  it("at the 12:00 UTC run (09:00 in Buenos Aires, same date) it reminds exactly who the UTC-day rule did", async () => {
    const AT_NOON_UTC = "2026-12-08T12:00:00Z";
    const fx = [
      fixed(4, "2026-12-07"), // yesterday: out
      fixed(5, "2026-12-09"), // tomorrow, starts after 24 h: in
      fixed(6, "2026-12-11"), // today + 3: in
      fixed(7, "2026-12-12"), // today + 4: out
    ];
    for (const f of fx) await db.exec(f.sql);
    const ids = fx.map((f) => `'${f.asg}'`).join(",");
    // The previous rule, spelled out with the same clock.
    const legacy = (
      await db.query<{ id: string }>(
        `select a.id from public.assignments a
           join public.meetings m on m.id = a.meeting_id
           join public.meeting_revisions r on r.id = m.published_revision_id
          where a.id in (${ids})
            and coalesce(r.local_date, m.date) between ('${AT_NOON_UTC}'::timestamptz at time zone 'UTC')::date
                                                   and ('${AT_NOON_UTC}'::timestamptz at time zone 'UTC')::date + 3
            and (r.scheduled_start is null or r.scheduled_start >= '${AT_NOON_UTC}'::timestamptz + interval '24 hours')
          order by a.id`,
      )
    ).rows.map((r) => r.id);
    expect(legacy).toHaveLength(2);
    await db.exec(`select private.send_assignment_reminders('${AT_NOON_UTC}')`);
    const got = (await kinds(4, "reminder_pending"))
      .map((r) => r.assignment_id)
      .filter((a) => fx.some((f) => f.asg === a))
      .sort();
    expect(got).toEqual(legacy);
  });
  it("the job without argument keeps working", async () => {
    await expect(
      db.exec("select private.send_assignment_reminders()"),
    ).resolves.toBeDefined();
  });
});
