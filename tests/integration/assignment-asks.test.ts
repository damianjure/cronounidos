import { afterAll, beforeAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

let db: PGlite;
const id = (n: number) =>
  `91000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  media = id(200),
  music = id(201),
  role = id(210),
  meeting = id(300),
  rev = id(310),
  welcome = id(320),
  position = id(330);
// Users: 1 admin (only plans), 2 Responsable of Media, 4 Ana, 6 Beto.
// Dana (403) has no account.
const [ana, beto, dana] = [id(400), id(401), id(403)];
const [asAna, asBeto, asDana, asWelcome] = [id(500), id(501), id(503), id(504)];
const planner = id(1),
  lead = id(2),
  anaUser = id(4),
  betoUser = id(6);
const DAY = "2099-01-04";

const as = async (user: string) =>
  db.exec(`select set_config('request.jwt.claim.sub','${user}',false)`);
const rows = async <T>(sql: string) => (await db.query<T>(sql)).rows;
const states = async (user: string) => {
  await as(user);
  return rows<{ person_id: string; state: string }>(
    `select person_id,state from public.meeting_ask_states('${meeting}') order by person_id,state`,
  );
};
const ask = async (user: string) => {
  await as(user);
  return (
    await rows<{ n: number }>(
      `select public.ask_meeting_people('${meeting}') n`,
    )
  )[0].n;
};
const mine = async (user: string) => {
  await as(user);
  return rows<{ date: string; new_items: string | null; answer: string }>(
    "select date::text,new_items,answer from public.list_my_asks()",
  );
};
const answer = async (user: string, status: string) => {
  await as(user);
  await db.query(`select public.answer_my_ask('${meeting}','${status}')`);
};
/** Changing a «puedo» already given says so, so a resent form cannot. */
const change = async (user: string, status: string) => {
  await as(user);
  await db.query(
    `select public.answer_my_ask('${meeting}','${status}',null,true)`,
  );
};
const status = async (assignment: string) =>
  (
    await rows<{ s: string }>(
      `select status::text s from public.assignments where id='${assignment}'`,
    )
  )[0].s;
const notices = async (kind: string) =>
  rows<{ user_id: string; payload_json: Record<string, unknown> }>(
    `select user_id,payload_json from public.assignment_notifications where kind::text='${kind}' order by user_id,created_at`,
  );
// The sender runs without a signed-in person.
const mails = async () =>
  (await db.exec("select set_config('request.jwt.claim.sub','',false)"), rows)<{
    user_id: string;
    message: Record<string, unknown> | null;
  }>(
    "select user_id,private.assignment_email_message(id) message from private.assignment_email_outbox order by user_id,created_at",
  );

beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create role service_role nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  const users = [1, 2, 4, 6];
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Preguntas','preguntas');
insert into auth.users(id,email,email_confirmed_at) values ${users.map((n) => `('${id(n)}','u${n}@example.invalid',now())`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${media}','${org}','Media'),('${music}','${org}','Música');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${media}','Operador de stream');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio'),('${dana}','${org}','Dana','Ficticia');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${anaUser}';
update public.profiles set person_id='${beto}',org_id='${org}' where user_id='${betoUser}';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${planner}','plan',null);
insert into public.area_roles(org_id,team_id,user_id,level) values('${org}','${media}','${lead}','responsible');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Título secreto','${DAY}','10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
 values('${rev}','${org}','${meeting}',1,'${planner}','${DAY}T13:00:00Z','Título secreto','${DAY}','10:00');
update public.meetings set draft_revision_id='${rev}' where id='${meeting}';
insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds) values('${welcome}','${org}','${rev}','Bienvenida',0,300);
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${position}','${org}','${meeting}','${media}','${role}','critical',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${asAna}','${org}','${meeting}','${position}','${ana}');
insert into public.assignments(id,org_id,meeting_id,block_id,person_id) values('${asBeto}','${org}','${meeting}','${welcome}','${beto}'),('${asDana}','${org}','${meeting}','${welcome}','${dana}');`);
});
afterAll(async () => await db.close());

it("each role counts only what it handles; no account is apart", async () => {
  // The planner has the activity without team; Media has its own Responsable.
  expect(await states(planner)).toEqual([
    { person_id: beto, state: "askable" },
    { person_id: dana, state: "no_account" },
  ]);
  expect(await states(lead)).toEqual([{ person_id: ana, state: "askable" }]);
  expect(await states(anaUser)).toEqual([]);
  expect(await ask(anaUser)).toBe(0);
});

it("someone who gets an account later becomes askable", async () => {
  const later = id(8);
  await db.exec("begin");
  await db.exec(
    `insert into auth.users(id,email,email_confirmed_at) values('${later}','u8@example.invalid',now());
     update public.profiles set approved_at=now(),person_id='${dana}',org_id='${org}' where user_id='${later}';
     insert into public.memberships(org_id,user_id,status) values('${org}','${later}','approved')`,
  );
  expect(await states(planner)).toContainEqual({
    person_id: dana,
    state: "askable",
  });
  await db.exec("rollback");
});

it("asking twice asks once, and nothing of the draft travels", async () => {
  expect(await ask(lead)).toBe(1);
  expect(await ask(lead)).toBe(0);
  expect(await ask(planner)).toBe(1);
  const sent = await notices("availability_asked");
  expect(sent.map((n) => [n.user_id, n.payload_json])).toEqual([
    [anaUser, { date: DAY }],
    [betoUser, { date: DAY }],
  ]);
  const queued = await mails();
  expect(queued).toHaveLength(2);
  expect(queued[0].message).toEqual({
    kind: "availability_asked",
    meetingId: meeting,
    date: DAY,
    roles: [],
  });
  expect(JSON.stringify(queued)).not.toContain("Título secreto");
  expect(await mine(anaUser)).toEqual([
    { date: DAY, new_items: null, answer: "pending" },
  ]);
  expect(await states(lead)).toEqual([{ person_id: ana, state: "asked" }]);
});

/** Runs the case and leaves the database as it was. */
const scratch = async (run: () => Promise<void>) => {
  await db.exec("begin");
  try {
    await run();
  } finally {
    await db.exec("rollback");
  }
};
const revision = (n: number, day: string) =>
  `insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
     values('${id(n)}','${org}','${meeting}',${n},'${planner}','${day}T13:00:00Z','Título secreto','${day}','10:00');
   update public.meetings set draft_revision_id='${id(n)}' where id='${meeting}'`;
const publish = (rev: string, day: string) =>
  `update public.meeting_revisions set published_at=now() where id='${rev}';
   update public.meetings set published_revision_id='${rev}',status='published',date='${day}' where id='${meeting}'`;

it("an answer to the draft's new date survives publishing it", () =>
  scratch(async () => {
    await db.exec(revision(320, "2099-01-11"));
    await ask(lead);
    await answer(anaUser, "confirmed");
    await db.exec(publish(id(320), "2099-01-11"));
    expect(await status(asAna)).toBe("confirmed");
  }));

it("a «puedo» given to a draft can be changed before publishing", () =>
  scratch(async () => {
    await ask(lead);
    await answer(anaUser, "confirmed");
    expect(await mine(anaUser)).toEqual([
      { date: DAY, new_items: null, answer: "confirmed" },
    ]);
    await expect(change(betoUser, "unavailable")).rejects.toThrow("Not asked");
  }));

it("a «puedo» is changed only on purpose", () =>
  scratch(async () => {
    await ask(lead);
    await answer(anaUser, "confirmed");
    await change(anaUser, "unavailable");
    expect(await status(asAna)).toBe("unavailable");
    expect(
      (await notices("planner_unavailable_response")).map((n) => n.user_id),
    ).toEqual([lead]);
  }));

it("a resent answer leaves the earlier «puedo» alone", () =>
  scratch(async () => {
    await ask(planner);
    await answer(betoUser, "confirmed");
    await db.exec(
      `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(331)}','${org}','${meeting}','${media}','${role}','required',2);
       insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${asWelcome}','${org}','${meeting}','${id(331)}','${beto}')`,
    );
    await ask(lead);
    await answer(betoUser, "unavailable");
    await db.exec("savepoint again");
    await expect(answer(betoUser, "unavailable")).rejects.toThrow("Not asked");
    await db.exec("rollback to again");
    expect(await status(asBeto)).toBe("confirmed");
  }));

it("a published «puedo» is not changed here, nor without a meeting", () =>
  scratch(async () => {
    await ask(lead);
    await answer(anaUser, "confirmed");
    await db.exec("savepoint s");
    await expect(
      db.query(`select public.answer_my_ask(null,'unsure',null,true)`),
    ).rejects.toThrow("Not asked");
    await db.exec("rollback to s");
    await db.exec(publish(rev, DAY));
    await expect(change(anaUser, "unavailable")).rejects.toThrow("Not asked");
  }));

it("answering a new question leaves the earlier «puedo» alone", () =>
  scratch(async () => {
    await ask(planner);
    await answer(betoUser, "confirmed");
    await db.exec(
      `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(331)}','${org}','${meeting}','${media}','${role}','required',2);
       insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${asWelcome}','${org}','${meeting}','${id(331)}','${beto}')`,
    );
    await ask(lead);
    await answer(betoUser, "unsure");
    expect(await status(asBeto)).toBe("confirmed");
    expect(await status(asWelcome)).toBe("unsure");
  }));

it("an answer for another date is asked again", () =>
  scratch(async () => {
    await answer(anaUser, "confirmed");
    await db.exec(revision(321, "2099-01-11"));
    expect(await states(lead)).toEqual([{ person_id: ana, state: "askable" }]);
    expect(await ask(lead)).toBe(1);
    expect(await status(asAna)).toBe("pending");
  }));

it("a draft programme beside another can be answered", () =>
  scratch(async () => {
    await db.exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(330)}','${org}','General','${DAY}','10:00');
       update public.meetings set parent_meeting_id='${id(330)}' where id='${meeting}'`,
    );
    expect(await mine(anaUser)).toHaveLength(1);
    await answer(anaUser, "confirmed");
    expect(await status(asAna)).toBe("confirmed");
  }));

it("an activity taken out of the draft is no longer asked", () =>
  scratch(async () => {
    await db.exec(revision(322, DAY));
    expect(await mine(betoUser)).toEqual([]);
  }));

it("after publishing, «no puedo» reaches the usual people", () =>
  scratch(async () => {
    await answer(anaUser, "confirmed");
    await db.exec(publish(rev, DAY));
    await as(anaUser);
    await db.exec(
      `update public.assignments set status='unavailable' where id='${asAna}'`,
    );
    expect(
      (await notices("planner_unavailable_response")).map((n) => n.user_id),
    ).toContain(planner);
  }));

it("who said «no puedo» is not told they were assigned", () =>
  scratch(async () => {
    await answer(anaUser, "unavailable");
    await db.exec(publish(rev, DAY));
    await db.exec(`select private.reconcile_assignment_notices('${meeting}')`);
    expect((await notices("assigned")).map((n) => n.user_id)).not.toContain(
      anaUser,
    );
  }));

it("anonymous and outsiders get nothing", async () => {
  await db.exec("set role anon");
  for (const call of [
    `meeting_ask_states('${meeting}')`,
    `ask_meeting_people('${meeting}')`,
    "list_my_asks()",
    `answer_my_ask('${meeting}','confirmed')`,
    `answer_my_ask('${meeting}','confirmed',null,true)`,
  ])
    await expect(db.query(`select public.${call}`)).rejects.toThrow(
      /permission denied/,
    );
  await db.exec("reset role");
  await as(id(99));
  await expect(
    db.query(`select public.meeting_ask_states('${meeting}')`),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    db.query(`select public.ask_meeting_people('${meeting}')`),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    db.query(`select public.answer_my_ask('${meeting}','confirmed')`),
  ).rejects.toThrow(/Not asked/);
});

it("the client cannot read or write the table", async () => {
  await db.exec("set role authenticated");
  await expect(
    db.query("select * from private.assignment_asks"),
  ).rejects.toThrow(/permission denied/);
  await db.exec("reset role");
});

it("only the person asked can answer", async () => {
  await expect(answer(lead, "confirmed")).rejects.toThrow("Not asked");
  await answer(betoUser, "unsure");
  expect(await status(asBeto)).toBe("unsure");
  expect(await status(asAna)).toBe("pending");
});

it("«no puedo» reaches only who asked", async () => {
  await answer(anaUser, "unavailable");
  expect(await status(asAna)).toBe("unavailable");
  expect(
    (await notices("planner_unavailable_response")).map((n) => n.user_id),
  ).toEqual([lead]);
});

it("a second tanda names what is new", async () => {
  await answer(betoUser, "confirmed");
  await db.exec(
    `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(331)}','${org}','${meeting}','${media}','${role}','required',2);
     insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${asWelcome}','${org}','${meeting}','${id(331)}','${beto}')`,
  );
  expect(await ask(lead)).toBe(1);
  expect(await mine(betoUser)).toEqual([
    { date: DAY, new_items: "Operador de stream", answer: "pending" },
  ]);
  const last = (await notices("availability_asked")).filter(
    (n) => n.user_id === betoUser,
  );
  expect(last.map((n) => n.payload_json)).toContainEqual({
    date: DAY,
    activity: "Operador de stream",
  });
});

it("another person in the place takes the question with it", async () => {
  await db.exec(
    `update public.assignments set person_id='${dana}' where id='${asWelcome}'`,
  );
  // Only the earlier «puedo» is left, still changeable.
  expect(await mine(betoUser)).toEqual([
    { date: DAY, new_items: null, answer: "confirmed" },
  ]);
  expect(
    await rows(
      `select 1 from private.assignment_asks where assignment_id='${asWelcome}'`,
    ),
  ).toEqual([]);
});

it("publishing does not ask an answered person again", async () => {
  await db.exec(
    `update public.meeting_revisions set published_at=now() where id='${rev}';
     update public.meetings set published_revision_id='${rev}',status='published' where id='${meeting}'`,
  );
  expect(await status(asBeto)).toBe("confirmed");
  expect(await mine(betoUser)).toEqual([]);
});

it("once published, who was not asked is not offered to be asked", async () => {
  expect(await states(planner)).toEqual([]);
});

it("another date puts everyone back to not asked", async () => {
  const next = id(312);
  await db.exec(
    `insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
       values('${next}','${org}','${meeting}',2,'${planner}','2099-01-11T13:00:00Z','Título secreto','2099-01-11','10:00');
     update public.meetings set draft_revision_id='${next}',date='2099-01-11' where id='${meeting}'`,
  );
  expect(await status(asAna)).toBe("pending");
  expect(await rows("select 1 from private.assignment_asks")).toEqual([]);
  expect(await mine(anaUser)).toEqual([]);
});

it("availability stops listing a day where the person already holds a place", async () => {
  // Only members are asked.
  await db.exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${media}','${ana}') on conflict do nothing;
     insert into private.availability_requests(org_id,team_id,person_id,date) values('${org}','${media}','${ana}','2099-01-11'),('${org}','${media}','${ana}','2099-01-18')`,
  );
  await as(anaUser);
  expect(
    await rows("select date::text from public.list_my_availability_requests()"),
  ).toEqual([{ date: "2099-01-18" }]);
});

it("availability stops asking for a team the person left, and asks again if they return", async () => {
  await db.exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${music}','${ana}') on conflict do nothing;
     insert into private.availability_requests(org_id,team_id,person_id,date) values('${org}','${music}','${ana}','2099-01-18')`,
  );
  const asked = async () => {
    await as(anaUser);
    return (
      await rows<{ team_name: string }>(
        "select team_name from public.list_my_availability_requests() where date='2099-01-18' order by 1",
      )
    ).map((r) => r.team_name);
  };
  expect(await asked()).toEqual(["Media", "Música"]);
  await db.exec(
    `delete from public.team_memberships where team_id='${media}' and person_id='${ana}'`,
  );
  // The other team still asks.
  expect(await asked()).toEqual(["Música"]);
  await db.exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${media}','${ana}')`,
  );
  expect(await asked()).toEqual(["Media", "Música"]);
  const [may] = await rows<{ anon: boolean }>(
    "select has_function_privilege('anon','public.list_my_availability_requests()','execute') anon",
  );
  expect(may.anon).toBe(false);
});

it("cancelling a meeting with parallel programmes mails each person once", async () => {
  const child = id(301);
  await db.exec(`delete from private.assignment_email_outbox;
    insert into public.meetings(id,org_id,title,date,start_local_time,parent_meeting_id) values('${child}','${org}','Chicos','2099-01-11','10:00','${meeting}');
    begin;
    insert into public.assignment_notifications(org_id,user_id,meeting_id,assignment_id,kind,payload_json)
     values('${org}','${anaUser}','${child}','${id(600)}','meeting_cancelled','{"role":"Sala","date":"2099-01-11"}'),
           ('${org}','${anaUser}','${meeting}','${asAna}','meeting_cancelled','{"role":"Stream","date":"2099-01-11"}');
    commit;`);
  expect(
    await rows(
      "select meeting_id,jsonb_array_length(items) n from private.assignment_email_outbox",
    ),
  ).toEqual([{ meeting_id: meeting, n: 2 }]);
});

it("lets only signed-in people answer, and nobody call the helpers", async () => {
  const may = async (role: string, fn: string) =>
    (
      await rows<{ ok: boolean }>(
        `select has_function_privilege('${role}','${fn}','execute') ok`,
      )
    )[0].ok;
  const answer =
    "public.answer_my_ask(uuid,public.confirmation_status,text,boolean)";
  expect(await may("authenticated", answer)).toBe(true);
  expect(await may("anon", answer)).toBe(false);
  for (const helper of ["my_asks", "my_answerable_asks"])
    for (const role of ["anon", "authenticated"])
      expect(await may(role, `private.${helper}(uuid)`)).toBe(false);
});
