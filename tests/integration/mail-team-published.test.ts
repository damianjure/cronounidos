import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, P, U } from "../helpers/e18-world";
import { id, org } from "../helpers/access-world";

// Avisos tanda 1 (S6-S10 of odd/tasks/avisos-tanda-1.md): when a meeting is
// published, each Responsable of each team gets one in-app notice and one mail
// with who is placed and which places are open. Always through the public
// publish RPC. Fictitious data only.
const MIGRATION =
  "supabase/migrations/20270218123100_team_published_notice.sql";
const sender = "crono@example.invalid",
  origin = "https://crono.example.invalid";
const guitar = id(910),
  bass = id(911),
  console_ = id(912),
  template = id(913);

let x: Awaited<ReturnType<typeof e18World>>;
const db = () => x.w.db;

type Snap = { meetingId: string; version: number };
const meta = (date: string, time = "10:00", title = "Domingo del equipo") =>
  JSON.stringify({
    title,
    date,
    startLocalTime: time,
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  });
const day = async (offset: number) =>
  (await db().query<{ d: string }>(`select (current_date+${offset})::text d`))
    .rows[0].d;
// A draft meeting made from the template: 2 Guitarra (music), 1 Bajo (music,
// critical) and 1 Consola (sound). Nobody is placed yet.
const draft = async (date: string, time = "10:00", tpl = template) =>
  (
    await x.w.as<{ s: Snap }>(
      U.admin,
      `select public.create_editor_meeting('${org}','${meta(date, time)}'::jsonb,'${tpl}') s`,
    )
  ).rows[0].s.meetingId;
const positions = async (meetingId: string, role: string) =>
  (
    await db().query<{ id: string }>(
      `select p.id from public.meeting_required_positions p join public.roles r on r.id=p.role_id
        where p.meeting_id='${meetingId}' and r.name='${role}' order by p.quantity_index`,
    )
  ).rows.map((r) => r.id);
let seq = 0;
const place = async (
  meetingId: string,
  person: string,
  role: string,
  index = 0,
  status = "pending",
) => {
  const pos = (await positions(meetingId, role))[index];
  const aid = id(5000 + seq++);
  await db().exec(
    `insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status)
     values('${aid}','${org}','${meetingId}','${pos}','${person}','${status}')`,
  );
  return aid;
};
const publish = async (
  meetingId: string,
  date: string,
  time = "10:00",
  by: number = U.admin,
) => {
  const { version, blocks } = (
    await db().query<{ version: number; blocks: unknown }>(
      `select m.version, coalesce((select jsonb_agg(b) from jsonb_array_elements(private.editor_snapshot(m.id)->'blocks') b),'[]') as blocks
         from public.meetings m where m.id='${meetingId}'`,
    )
  ).rows[0];
  await x.w.as(
    by,
    `select public.publish_editor_snapshot('${meetingId}',${version},'${meta(date, time)}'::jsonb,'${JSON.stringify(blocks)}'::jsonb)`,
  );
};
type Notice = {
  user_id: string;
  meeting_id: string;
  payload_json: Record<string, unknown>;
};
const notices = async (meetingId?: string) =>
  (
    await db().query<Notice>(
      `select user_id,meeting_id,payload_json from public.assignment_notifications
        where kind::text='team_published' ${meetingId ? `and meeting_id='${meetingId}'` : ""}
        order by created_at,id`,
    )
  ).rows;
type Mail = {
  user_id: string;
  class: string;
  fact: string;
  status: string;
  last_error: string | null;
  payload: Record<string, unknown>;
};
const mails = async () =>
  (
    await db().query<Mail>(
      `select user_id,class,fact,status,last_error,payload from private.mail_outbox
        where kind='team_published' order by created_at,id`,
    )
  ).rows;
const claim = async () => {
  await db().exec("set role service_role");
  try {
    return (
      await db().query<{ jobs: { kind: string }[] }>(
        "select public.claim_mail_emails($1,$2,5) jobs",
        [sender, origin],
      )
    ).rows[0].jobs;
  } finally {
    await db().exec("reset role");
  }
};

beforeAll(async () => {
  x = await e18World();
  await db().exec(`
    update auth.users set email='u'||right(id::text,3)||'@example.invalid',email_confirmed_at=now();
    insert into public.roles(id,org_id,team_id,name) values
      ('${guitar}','${org}','${x.teams.music}','Guitarra'),('${bass}','${org}','${x.teams.music}','Bajo'),
      ('${console_}','${org}','${x.teams.sound}','Consola');
    insert into public.meeting_templates(id,org_id,name,definition_json) values
     ('${template}','${org}','Domingo','{"blocks":[],"requiredPositions":[
       {"teamId":"${x.teams.music}","roleId":"${guitar}","priority":"required","quantity":2},
       {"teamId":"${x.teams.music}","roleId":"${bass}","priority":"critical","quantity":1},
       {"teamId":"${x.teams.sound}","roleId":"${console_}","priority":"required","quantity":1}]}');
    -- Wall clock must not matter: quiet hours (if present) are off here.
    do $q$ begin
     if to_regprocedure('private.mail_quiet_now()') is not null then
      create or replace function private.mail_quiet_now() returns boolean language sql as 'select false';
     end if; end $q$;`);
}, 120_000);
afterAll(async () => await db().close());
beforeEach(async () => {
  await db().exec(
    `delete from private.mail_outbox; delete from private.mail_preferences;
     delete from public.assignment_notifications;
     update public.memberships set status='approved' where org_id='${org}';
     update public.teams set active=true where org_id='${org}';`,
  );
});

describe("registration", () => {
  it("is notice mail that a person can mute", async () => {
    expect(
      (
        await db().query(
          "select kind,class from private.mail_kinds where kind='team_published'",
        )
      ).rows,
    ).toEqual([{ kind: "team_published", class: "notice" }]);
    await x.w.as(
      U.musicResp,
      "select public.set_my_mail_muted(array['team_published'])",
    );
    expect(
      (
        await x.w.as<{ m: string[] }>(
          U.musicResp,
          "select public.my_mail_muted() m",
        )
      ).rows[0].m,
    ).toEqual(["team_published"]);
  });

  it("anon and a signed-in user cannot call the new functions", async () => {
    for (const who of [null, U.admin])
      for (const sql of [
        `select private.team_published_mail_open('${id(U.musicResp)}','${id(1)}:${id(2)}:${id(3)}')`,
        "select private.queue_team_published_mail()",
        "select private.queue_team_published_notices()",
        `select private.notify_team_published('${id(1)}')`,
        `select private.team_published_window_open('${id(1)}')`,
        `select private.team_takes_part('${id(1)}','${id(2)}')`,
      ])
        expect(await x.outcome(who, sql)).toMatch(
          /permission denied|does not exist/i,
        );
  });
});

describe("one notice per team and Responsable", () => {
  it("tells each team who is placed and which places are open", async () => {
    const date = await day(20);
    const m = await draft(date);
    await place(m, P.musicCollab, "Guitarra");
    await place(m, P.musicResp, "Guitarra", 1);
    await place(m, P.noAccount, "Bajo");
    await place(m, P.soundCollab, "Consola");
    expect(await notices()).toEqual([]); // a draft notifies nobody
    await publish(m, date);

    const got = await notices(m);
    expect(got).toHaveLength(2);
    const music = got.find((n) => n.user_id === id(U.musicResp))!;
    expect(music.payload_json).toEqual({
      title: "Domingo del equipo",
      date,
      time: "10:00",
      team: "Música",
      teamId: x.teams.music,
      people: ["Marta", "Pedro", "Sofía"],
      peopleTotal: 3,
      open: [],
      openTotal: 0,
      fingerprint: expect.stringMatching(/^[0-9a-f]{32}$/),
    });
    const sound = got.find((n) => n.user_id === id(U.soundResp))!;
    expect(sound.payload_json).toMatchObject({
      team: "Sonido",
      people: ["Luis"],
      peopleTotal: 1,
      open: [],
      openTotal: 0,
    });
  });

  it("lists the open places by role", async () => {
    const date = await day(20);
    const m = await draft(date);
    await place(m, P.musicCollab, "Guitarra");
    await publish(m, date);
    const music = (await notices(m)).find(
      (n) => n.user_id === id(U.musicResp),
    )!;
    expect(music.payload_json).toMatchObject({
      people: ["Sofía"],
      peopleTotal: 1,
      open: ["Bajo", "Guitarra"],
      openTotal: 2,
    });
    // Nobody in the sound team: still a team with a required place.
    const sound = (await notices(m)).find(
      (n) => n.user_id === id(U.soundResp),
    )!;
    expect(sound.payload_json).toMatchObject({
      people: [],
      peopleTotal: 0,
      open: ["Consola"],
      openTotal: 1,
    });
  });

  it("does not count «no puedo» as placed: the place is open", async () => {
    const date = await day(20);
    const m = await draft(date);
    await place(m, P.musicCollab, "Guitarra", 0, "unavailable");
    await publish(m, date);
    const music = (await notices(m)).find(
      (n) => n.user_id === id(U.musicResp),
    )!;
    expect(music.payload_json).toMatchObject({
      people: [],
      open: ["Bajo", "Guitarra", "Guitarra"],
    });
  });

  it("caps the lists and keeps the real totals", async () => {
    const date = await day(20);
    const m = await draft(date);
    const names = Array.from({ length: 10 }, (_, i) => id(1100 + i));
    await db().exec(
      names
        .map(
          (p, i) =>
            `insert into public.people(id,org_id,first_name,last_name) values('${p}','${org}','Persona${String(i).padStart(2, "0")}','Demo');`,
        )
        .join(""),
    );
    // Eight extra quantity on a required position: 10 Guitarra, 10 people.
    await db().exec(
      `insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index)
       select '${org}','${m}','${x.teams.music}','${guitar}','required',g from generate_series(3,12) g`,
    );
    for (let i = 0; i < 10; i++) await place(m, names[i], "Guitarra", i);
    await publish(m, date);
    const music = (await notices(m)).find(
      (n) => n.user_id === id(U.musicResp),
    )!;
    expect(music.payload_json.people).toHaveLength(8);
    expect(music.payload_json.peopleTotal).toBe(10);
    expect(music.payload_json.open).toEqual(["Bajo", "Guitarra", "Guitarra"]);
    expect(music.payload_json.openTotal).toBe(3);
    await db().exec(
      `update public.people set active=true where id in (${names.map((n) => `'${n}'`).join(",")})`,
    );
  });

  it("two Responsables of a team get one each", async () => {
    await db().exec(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(U.musicCollab)}','${x.teams.music}','responsible')
       on conflict(org_id,user_id,team_id) do update set level='responsible'`,
    );
    try {
      const date = await day(20);
      const m = await draft(date);
      await publish(m, date);
      const users = (await notices(m)).map((n) => n.user_id).sort();
      expect(users).toEqual(
        [id(U.musicCollab), id(U.musicResp), id(U.soundResp)].sort(),
      );
    } finally {
      await db().exec(
        `update public.area_roles set level='collaborator' where org_id='${org}' and user_id='${id(U.musicCollab)}' and team_id='${x.teams.music}'`,
      );
    }
  });

  it("leaves out the payload's notes, emails and phones", async () => {
    const date = await day(20);
    const m = await draft(date);
    const aid = await place(m, P.musicCollab, "Guitarra");
    await db().exec(
      `update public.assignments set manager_note='llamar a 1155550000 o a@ejemplo.org' where id='${aid}'`,
    );
    await publish(m, date);
    const text = JSON.stringify((await notices(m)).map((n) => n.payload_json));
    expect(text).not.toMatch(/@|1155|llamar|note|phone|email/i);
    expect(JSON.stringify((await mails()).map((r) => r.payload))).not.toMatch(
      /@|1155|llamar|note|phone|email/i,
    );
  });
});

describe("who does not get it", () => {
  it("the person who publishes", async () => {
    await db().exec(
      `insert into public.memberships(org_id,user_id,status) values('${org}','${id(U.admin)}','approved') on conflict do nothing;
       insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(U.admin)}','${x.teams.music}','responsible')`,
    );
    try {
      const date = await day(20);
      const m = await draft(date);
      await publish(m, date);
      const users = (await notices(m)).map((n) => n.user_id);
      expect(users).not.toContain(id(U.admin));
      expect(users).toContain(id(U.musicResp));
    } finally {
      await db().exec(
        `delete from public.area_roles where org_id='${org}' and user_id='${id(U.admin)}'`,
      );
    }
  });

  it("a Responsable who cannot read the meeting", async () => {
    await db().exec(
      `create temp table saved_grants as select * from public.permission_grants
        where org_id='${org}' and subject_user_id='${id(U.soundResp)}' and permission::text in ('read_agenda','plan');
       delete from public.permission_grants
        where org_id='${org}' and subject_user_id='${id(U.soundResp)}' and permission::text in ('read_agenda','plan')`,
    );
    try {
      const date = await day(20);
      const m = await draft(date);
      await publish(m, date);
      expect((await notices(m)).map((n) => n.user_id)).toEqual([
        id(U.musicResp),
      ]);
    } finally {
      await db().exec(
        `insert into public.permission_grants select * from saved_grants; drop table saved_grants`,
      );
    }
  });

  it("a team without a Responsable", async () => {
    await db().exec(
      `update public.area_roles set level='collaborator' where org_id='${org}' and user_id='${id(U.soundResp)}' and team_id='${x.teams.sound}'`,
    );
    try {
      const date = await day(20);
      const m = await draft(date);
      await publish(m, date);
      expect((await notices(m)).map((n) => n.user_id)).toEqual([
        id(U.musicResp),
      ]);
    } finally {
      await db().exec(
        `update public.area_roles set level='responsible' where org_id='${org}' and user_id='${id(U.soundResp)}' and team_id='${x.teams.sound}'`,
      );
    }
  });

  it("a Responsable whose account is not approved", async () => {
    await db().exec(
      `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.soundResp)}'`,
    );
    const date = await day(20);
    const m = await draft(date);
    await publish(m, date);
    expect((await notices(m)).map((n) => n.user_id)).toEqual([id(U.musicResp)]);
  });

  it("a team withdrawn from a rehearsal", async () => {
    const date = await day(20);
    const m = await draft(date);
    await db().exec(
      `update public.meetings set owner_team_id='${x.teams.music}' where id='${m}';
       insert into public.rehearsal_invitations(org_id,meeting_id,team_id,status,invited_by)
       values('${org}','${m}','${x.teams.sound}','withdrawn','${id(U.admin)}')`,
    );
    await publish(m, date);
    expect((await notices(m)).map((n) => n.user_id)).toEqual([id(U.musicResp)]);
  });

  it("a meeting that already started", async () => {
    const date = await day(20);
    const m = await draft(date);
    await publish(m, date);
    expect(await notices(m)).toHaveLength(2);
    // Publishing over a running meeting is refused by guard_started_meeting, and
    // «Aplicar cambios» moves the live first: ask the notice function directly.
    await db().exec(
      `insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version)
       select id,org_id,published_revision_id,'running',now(),1 from public.meetings where id='${m}'`,
    );
    await place(m, P.musicCollab, "Guitarra");
    await db().exec(`select private.notify_team_published('${m}')`);
    expect(await notices(m)).toHaveLength(2);
  });

  it("a meeting that is in the past", async () => {
    const m = await draft(await day(20));
    await db().exec(
      `update public.meetings set date=current_date-1 where id='${m}'`,
    );
    await publish(m, await day(-1));
    expect(await notices(m)).toEqual([]);
    expect(await mails()).toEqual([]);
  });
});

describe("a republish", () => {
  const setup = async () => {
    const date = await day(20);
    const m = await draft(date);
    await place(m, P.musicCollab, "Guitarra");
    await place(m, P.soundCollab, "Consola");
    await publish(m, date);
    return { date, m };
  };

  it("with nothing changed notifies nobody", async () => {
    const { date, m } = await setup();
    const before = (await notices(m)).length;
    const mailsBefore = (await mails()).length;
    await publish(m, date);
    expect(await notices(m)).toHaveLength(before);
    expect(await mails()).toHaveLength(mailsBefore);
  });

  it("with a title change only notifies nobody", async () => {
    const { date, m } = await setup();
    const before = (await notices(m)).length;
    await x.w.as(
      U.admin,
      `select public.publish_editor_snapshot('${m}',(select version from public.meetings where id='${m}'),'${meta(date, "10:00", "Otro nombre")}'::jsonb,'[]'::jsonb)`,
    );
    expect(await notices(m)).toHaveLength(before);
  });

  it("with a new person gives one update to that team and replaces its unsent mail", async () => {
    const { date, m } = await setup();
    expect(await mails()).toHaveLength(2);
    await place(m, P.musicResp, "Guitarra", 1);
    await publish(m, date);
    const got = await notices(m);
    expect(got).toHaveLength(3);
    const last = got.at(-1)!;
    expect(last.user_id).toBe(id(U.musicResp));
    expect(last.payload_json).toMatchObject({
      update: true,
      teamChanged: true,
      people: ["Marta", "Sofía"],
    });
    const rows = await mails();
    const music = rows.filter((r) => r.user_id === id(U.musicResp));
    expect(music.map((r) => r.status)).toEqual(["cancelled", "pending"]);
    expect(music[0].last_error).toBe("replaced");
    expect(rows.filter((r) => r.user_id === id(U.soundResp))).toHaveLength(1);
    expect(await claim()).toHaveLength(2);
  });

  it("with a new date says the day changed, not the team", async () => {
    const { m } = await setup();
    const date2 = await day(27);
    await publish(m, date2);
    const got = (await notices(m)).slice(2);
    expect(got).toHaveLength(2);
    for (const n of got)
      expect(n.payload_json).toMatchObject({
        update: true,
        date: date2,
        previousDate: await day(20),
      });
    expect(got[0].payload_json.teamChanged).toBeUndefined();
  });

  it("with a new time says the hour changed", async () => {
    const { date, m } = await setup();
    await publish(m, date, "18:00");
    const got = (await notices(m)).slice(2);
    expect(got).toHaveLength(2);
    expect(got[0].payload_json).toMatchObject({
      update: true,
      time: "18:00",
      previousTime: "10:00",
    });
  });
});

describe("the mail", () => {
  const publishOne = async () => {
    const date = await day(20);
    const m = await draft(date);
    await place(m, P.musicCollab, "Guitarra");
    await publish(m, date);
    return { date, m };
  };

  it("is queued once per notice, from the notice, with the notice id", async () => {
    const { m } = await publishOne();
    const rows = await mails();
    expect(rows).toHaveLength(2);
    const ids = (
      await db().query<{ id: string }>(
        `select id from public.assignment_notifications where user_id='${id(U.musicResp)}' and kind::text='team_published'`,
      )
    ).rows;
    const mine = rows.find((r) => r.user_id === id(U.musicResp))!;
    expect(mine).toMatchObject({
      class: "notice",
      fact: `${m}:${x.teams.music}:${ids[0].id}`,
    });
    expect(mine.payload).toMatchObject({
      meetingId: m,
      teamId: x.teams.music,
      team: "Música",
      open: ["Bajo", "Guitarra"],
    });
  });

  it("goes out while the meeting is published and the person is Responsable", async () => {
    await publishOne();
    const jobs = await claim();
    expect(jobs).toHaveLength(2);
    expect(jobs.every((j) => j.kind === "team_published")).toBe(true);
  });

  it("is not sent to someone who muted it", async () => {
    await publishOne();
    await x.w.as(
      U.musicResp,
      "select public.set_my_mail_muted(array['team_published'])",
    );
    expect(await claim()).toHaveLength(1);
    expect(
      (await mails()).find((r) => r.user_id === id(U.musicResp)),
    ).toMatchObject({ status: "cancelled", last_error: "muted_by_user" });
  });

  it("is cancelled when the person is no longer Responsable of the team", async () => {
    await publishOne();
    await db().exec(
      `update public.area_roles set level='collaborator' where org_id='${org}' and user_id='${id(U.musicResp)}' and team_id='${x.teams.music}'`,
    );
    try {
      expect(await claim()).toHaveLength(1);
      expect(
        (await mails()).find((r) => r.user_id === id(U.musicResp)),
      ).toMatchObject({ status: "cancelled", last_error: "no_longer_valid" });
    } finally {
      await db().exec(
        `update public.area_roles set level='responsible' where org_id='${org}' and user_id='${id(U.musicResp)}' and team_id='${x.teams.music}'`,
      );
    }
  });

  it("is cancelled when the meeting was cancelled or is no longer published", async () => {
    const { m } = await publishOne();
    await db().exec(
      `update public.meetings set status='cancelled' where id='${m}'`,
    );
    // The cancellation itself is another mail (team_cancelled).
    expect((await claim()).filter((j) => j.kind === "team_published")).toEqual(
      [],
    );
    expect((await mails()).map((r) => r.status)).toEqual([
      "cancelled",
      "cancelled",
    ]);
  });

  it("is cancelled when the meeting date is now past", async () => {
    const { m } = await publishOne();
    // Time cannot be moved in a test and a published revision is immutable:
    // move its date with the triggers off.
    await db().exec(
      `set session_replication_role=replica;
       update public.meetings set date=current_date-2 where id='${m}';
       update public.meeting_revisions set local_date=current_date-2 where id=(select published_revision_id from public.meetings where id='${m}');
       set session_replication_role=origin;`,
    );
    expect(await claim()).toEqual([]);
  });

  it("a send that already began goes to review", async () => {
    const { m } = await publishOne();
    expect(await claim()).toHaveLength(2);
    await db().exec(
      `update public.meetings set status='cancelled' where id='${m}';
       update private.mail_outbox set lease_until=clock_timestamp()-interval '1 minute' where kind='team_published'`,
    );
    expect((await claim()).filter((j) => j.kind === "team_published")).toEqual(
      [],
    );
    expect((await mails()).map((r) => r.status)).toEqual(["review", "review"]);
  });
});

describe("found in review", () => {
  const mine = async (user: number) =>
    (await mails()).filter((r) => r.user_id === id(user));

  it("a Responsable reads only their own notices", async () => {
    const date = await day(20);
    const m = await draft(date);
    await publish(m, date);
    const seen = await x.w.as<{ user_id: string }>(
      U.musicResp,
      "select user_id from public.assignment_notifications where kind::text='team_published'",
    );
    expect(seen.rows).toEqual([{ user_id: id(U.musicResp) }]);
  });

  it("a rehearsal guest hears it once accepted, not while invited", async () => {
    const date = await day(20);
    const m = await draft(date);
    await db().exec(
      `update public.meetings set owner_team_id='${x.teams.music}' where id='${m}';
       insert into public.rehearsal_invitations(org_id,meeting_id,team_id,status,invited_by)
       values('${org}','${m}','${x.teams.sound}','pending','${id(U.admin)}')`,
    );
    await publish(m, date);
    expect((await notices(m)).map((n) => n.user_id)).toEqual([id(U.musicResp)]);
    await db().exec(
      `update public.rehearsal_invitations set status='accepted' where meeting_id='${m}'`,
    );
    await publish(m, date);
    expect((await notices(m)).map((n) => n.user_id)).toEqual([
      id(U.musicResp),
      id(U.soundResp),
    ]);
    // Held mail of a team that then withdraws is not sent.
    await db().exec(
      `update public.rehearsal_invitations set status='withdrawn' where meeting_id='${m}'`,
    );
    expect(await claim()).toHaveLength(1);
    expect((await mine(U.soundResp))[0]).toMatchObject({
      status: "cancelled",
      last_error: "no_longer_valid",
    });
  });

  it("held mail is not sent to someone who can no longer read the meeting", async () => {
    const date = await day(20);
    const m = await draft(date);
    await publish(m, date);
    await db().exec(
      `create temp table saved_grants as select * from public.permission_grants
        where org_id='${org}' and subject_user_id='${id(U.soundResp)}' and permission::text in ('read_agenda','plan');
       delete from public.permission_grants
        where org_id='${org}' and subject_user_id='${id(U.soundResp)}' and permission::text in ('read_agenda','plan')`,
    );
    try {
      expect(await claim()).toHaveLength(1);
      expect((await mine(U.soundResp))[0].status).toBe("cancelled");
    } finally {
      await db().exec(
        "insert into public.permission_grants select * from saved_grants; drop table saved_grants",
      );
    }
  });

  it("a team left with nobody and no place hears it", async () => {
    const date = await day(20);
    const m = await draft(date);
    const a = await place(m, P.soundCollab, "Consola");
    await publish(m, date);
    await db().exec(
      `update public.assignments set status='unavailable' where id='${a}';
       update public.meeting_required_positions set priority='optional' where meeting_id='${m}' and team_id='${x.teams.sound}'`,
    );
    await publish(m, date);
    const last = (await notices(m)).at(-1)!;
    expect(last.user_id).toBe(id(U.soundResp));
    expect(last.payload_json).toMatchObject({
      update: true,
      teamChanged: true,
      people: [],
      open: [],
    });
    // And only once.
    const n = (await notices(m)).length;
    await publish(m, date);
    expect(await notices(m)).toHaveLength(n);
  });

  it("notices a change between two people with the same first name", async () => {
    const [one, two] = [id(1201), id(1202)];
    await db().exec(
      `insert into public.people(id,org_id,first_name,last_name) values
        ('${one}','${org}','Ana','Demo'),('${two}','${org}','Ana','Prueba')`,
    );
    const date = await day(20);
    const m = await draft(date);
    const a = await place(m, one, "Guitarra");
    await publish(m, date);
    await db().exec(
      `update public.assignments set status='unavailable' where id='${a}'`,
    );
    await place(m, two, "Guitarra", 1);
    await publish(m, date);
    expect((await notices(m)).at(-1)).toMatchObject({
      user_id: id(U.musicResp),
      payload_json: { update: true, teamChanged: true, people: ["Ana"] },
    });
    expect((await mails()).at(-1)!.payload).not.toHaveProperty("fingerprint");
  });

  it("a held first mail that is replaced still reads as the first one", async () => {
    const date = await day(20);
    const m = await draft(date);
    await publish(m, date);
    await place(m, P.musicCollab, "Guitarra");
    await publish(m, date);
    const last = (await mine(U.musicResp)).at(-1)!;
    expect(last.status).toBe("pending");
    expect(last.payload).toMatchObject({ people: ["Sofía"] });
    expect(last.payload).not.toHaveProperty("update");
    expect(last.payload).not.toHaveProperty("teamChanged");
  });

  it("a replaced mail keeps the date the person last heard by mail", async () => {
    const date = await day(20);
    const m = await draft(date);
    await publish(m, date);
    expect(await claim()).toHaveLength(2); // the first mail went out
    const date2 = await day(27);
    await publish(m, date2);
    await place(m, P.musicCollab, "Guitarra");
    await publish(m, date2);
    expect((await mine(U.musicResp)).at(-1)!.payload).toMatchObject({
      update: true,
      teamChanged: true,
      date: date2,
      previousDate: date,
    });
  });

  it("a date that goes back before the mail left is no news", async () => {
    const date = await day(20);
    const m = await draft(date);
    await publish(m, date);
    expect(await claim()).toHaveLength(2);
    await publish(m, await day(27));
    await publish(m, date);
    expect((await mails()).filter((r) => r.status === "pending")).toEqual([]);
  });
});

it("the notice leaves 48 hours after the meeting is cancelled, not before", async () => {
  const date = await day(20);
  const m = await draft(date);
  await publish(m, date);
  await db().exec(
    `update public.meetings set status='cancelled' where id='${m}'`,
  );
  await db().exec(
    "select private.expire_operational_notices(clock_timestamp()+interval '47 hours')",
  );
  expect(await notices(m)).toHaveLength(2);
  await db().exec(
    "select private.expire_operational_notices(clock_timestamp()+interval '49 hours')",
  );
  expect(await notices(m)).toEqual([]);
});

describe("safety", () => {
  it("an error in the notice does not block publishing", async () => {
    const date = await day(20);
    const m = await draft(date);
    await db().exec(
      `create or replace function private.team_published_window_open(p_meeting uuid) returns boolean
       language plpgsql as $f$ begin raise exception 'boom'; end $f$`,
    );
    try {
      await publish(m, date);
    } finally {
      await db().exec(readFileSync(MIGRATION, "utf8"));
    }
    expect(
      (
        await db().query<{ status: string }>(
          `select status from public.meetings where id='${m}'`,
        )
      ).rows[0].status,
    ).toBe("published");
    expect(await notices(m)).toEqual([]);
  });

  it("an error in the mail does not block the notice", async () => {
    await db().exec(
      "delete from private.mail_kinds where kind='team_published'",
    );
    try {
      const date = await day(20);
      const m = await draft(date);
      await publish(m, date);
      expect(await notices(m)).toHaveLength(2);
      expect(await mails()).toEqual([]);
    } finally {
      await db().exec(
        "insert into private.mail_kinds(kind,class) values('team_published','notice')",
      );
    }
  });

  it("existing «assigned» notices are unchanged", async () => {
    const date = await day(20);
    const m = await draft(date);
    await place(m, P.musicCollab, "Guitarra");
    await publish(m, date);
    const assigned = (
      await db().query<{
        user_id: string;
        payload_json: Record<string, unknown>;
      }>(
        `select user_id,payload_json from public.assignment_notifications where meeting_id='${m}' and kind::text='assigned'`,
      )
    ).rows;
    expect(assigned.map((a) => a.user_id)).toEqual([id(U.musicCollab)]);
    expect(Object.keys(assigned[0].payload_json)).not.toContain("people");
  });
});

describe("the migration", () => {
  it("can be applied twice without changing anything", async () => {
    const sql = readFileSync(MIGRATION, "utf8");
    const snapshot = async () =>
      (
        await db().query<{ s: string }>(
          `select md5(coalesce((select string_agg(pg_get_functiondef(p.oid),'|' order by p.oid::regprocedure::text) from pg_proc p where p.proname in ('notify_team_published','queue_team_published_mail','team_published_mail_open','team_published_window_open','claim_mail_emails')),'')
            ||(select string_agg(kind||class,',' order by kind) from private.mail_kinds)
            ||(select string_agg(tgname,',' order by tgname) from pg_trigger where not tgisinternal)) s`,
        )
      ).rows[0].s;
    const before = await snapshot();
    await db().exec(sql);
    await db().exec(sql);
    expect(await snapshot()).toBe(before);
  });
});
