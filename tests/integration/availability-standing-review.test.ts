import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, U, P, id, org, meeting } from "../helpers/e18-world";

// «¿Podés el…?», migration 20270218134200: what the permissions review of
// 20270218134100 found. Each case runs in its own transaction.
let x: Awaited<ReturnType<typeof e18World>>;
let music: string;
let sound: string;
const other = id(712);
const day = (n: number) => `(current_date+${n})`;
const ask = async (n: number | number[], who: number = U.musicResp) =>
  (
    await x.rows(
      who,
      `select public.request_availability('${music}',array[${[n].flat().map(day).join(",")}]::date[]) n`,
    )
  )[0].n;
const mine = async (who: number) =>
  (
    await x.rows(
      who,
      `select date-current_date n from public.list_my_availability_requests() where answer='pending' order by 1`,
    )
  ).map((r) => r.n);
const answer = (who: number, n: number) =>
  x.rows(
    who,
    `select public.respond_availability('${music}',${day(n)}::date,'can')`,
  );
const changes = (who: number) =>
  x.rows(
    who,
    `select date-current_date n, change, moved_to-current_date "to" from public.team_asked_days('${music}')`,
  );
/** What this person reads in the app: «Respondieron {answered} de {asked}». */
const told = async (who: number) =>
  (
    await x.rows(
      who,
      `select payload_json->'answered' answered, payload_json->'asked' asked
         from public.assignment_notifications where kind='availability_answered' order by created_at`,
    )
  ).map((r) => `${r.answered}/${r.asked}`);
const stored = async () =>
  (
    await x.w.db.query(
      `select 1 from public.assignment_notifications where kind='availability_answered'`,
    )
  ).rows.length;
const links = async () =>
  (
    await x.w.db.query<{ meeting_id: string | null }>(
      `select distinct meeting_id from private.availability_requests`,
    )
  ).rows.map((r) => r.meeting_id);
const meet = (n: number, owner: string | null, key = other) =>
  x.w.db.exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id)
     values('${key}','${org}','Otra',${day(n)},'10:00',${owner ? `'${owner}'` : "null"})`,
  );
const cancel = (key: string) =>
  x.w.db.exec(
    `update public.meetings set status='cancelled' where id='${key}'`,
  );
/** What the end of a transaction runs: the deferred triggers. */
const settle = () => x.w.db.exec("set constraints all immediate");
const lead = (who: number, teams: string[]) =>
  x.w.save(
    who,
    null,
    teams.map((team) => ({ team, level: "responsible" as const })),
  );

beforeAll(async () => {
  x = await e18World();
  ({ music, sound } = x.teams);
  await x.w.db.exec(
    `update public.profiles set person_id='${P.noAccount}',org_id='${org}' where user_id='${id(U.other)}'`,
  );
});
beforeEach(async () => {
  await x.w.db.exec("rollback; begin").catch(() => x.w.db.exec("begin"));
});
afterAll(async () => await x.w.db.close());

describe("a rehearsal of another team", () => {
  it("is not linked to this team's question, nor closes it", async () => {
    await ask(30);
    await meet(30, sound);
    expect(await links()).toEqual([null]);
    await cancel(other);
    expect(await mine(U.musicCollab)).toEqual([30]);
    // Nor for whoever sees every rehearsal.
    await ask(30, U.admin);
    expect(await links()).toEqual([null]);
  });

  it("closes nothing where it was already linked, cancelled or moved", async () => {
    await ask(30);
    await meet(30, sound);
    await x.w.db.exec(
      `update private.availability_requests set meeting_id='${other}'`,
    );
    await x.w.db.exec(
      `update public.meetings set date=${day(33)} where id='${other}'`,
    );
    expect(await mine(U.musicCollab)).toEqual([30]);
    await cancel(other);
    expect(await mine(U.musicCollab)).toEqual([30]);
    expect(await changes(U.admin)).toEqual([]);
  });

  it("is not offered to be linked by hand either", async () => {
    await ask(30);
    await meet(30, sound);
    const status = `select * from public.availability_link_status('${other}')`;
    const retry = `select * from public.retry_availability_link('${other}')`;
    expect(await x.rows(U.admin, status)).toEqual([{ pending: 0 }]);
    expect(await x.rows(U.admin, retry)).toEqual([{ linked: 0, pending: 0 }]);
    // The own one is linked as soon as it is created, and closes it.
    await meet(30, music, id(713));
    expect(await links()).toEqual([id(713)]);
    await cancel(id(713));
    expect(await mine(U.musicCollab)).toEqual([]);
  });
});

describe("whoever asked and may ask no more", () => {
  beforeEach(async () => {
    await ask([30, 31]);
    await answer(U.musicCollab, 30);
    expect(await told(U.musicResp)).toEqual(["1/2"]);
  });

  it("loses the notice when leaving the team", async () => {
    await lead(U.musicResp, []);
    await settle();
    expect(await told(U.musicResp)).toEqual([]);
    expect(await stored()).toBe(0);
  });

  it("keeps it when the access is saved again or gains a team", async () => {
    await lead(U.musicResp, [music, sound]);
    await settle();
    expect(await told(U.musicResp)).toEqual(["1/2"]);
  });

  it("a suspended account keeps it, and is looked at again on return", async () => {
    const status = (s: string) =>
      x.w.db.exec(
        `update public.memberships set status='${s}' where user_id='${id(U.musicResp)}'`,
      );
    await settle();
    await status("suspended");
    expect(await stored()).toBe(1);
    await status("approved");
    expect(await told(U.musicResp)).toEqual(["1/2"]);
    await status("suspended");
    await x.w.db.exec(
      `delete from public.permission_grants where subject_user_id='${id(U.musicResp)}' and permission='assign'`,
    );
    expect(await stored()).toBe(1);
    await status("approved");
    expect(await stored()).toBe(0);
  });

  it("a team turned off takes it away", async () => {
    await x.w.db.exec(
      `update public.teams set active=false where id='${music}'`,
    );
    await settle();
    expect(await stored()).toBe(0);
  });

  it("leaves the questions to whoever asks again, answers included", async () => {
    await lead(U.musicResp, []);
    await lead(U.soundResp, [music]);
    await settle();
    // The same two people, two days.
    expect(await ask([30, 31], U.soundResp)).toBe(4);
    await answer(U.other, 31);
    expect(await told(U.soundResp)).toEqual(["2/2"]);
    expect(await told(U.musicResp)).toEqual([]);
  });

  it("so does an account that was deleted", async () => {
    await x.w.db.exec(
      `update private.availability_requests set requested_by=null`,
    );
    await ask([30, 31], U.programResp);
    await answer(U.other, 31);
    expect(await told(U.programResp)).toEqual(["2/3"]);
  });

  it("while they still may, nobody takes them over", async () => {
    // Only who had not been asked: the Responsable, two days.
    expect(await ask([30, 31], U.programResp)).toBe(2);
    await answer(U.other, 31);
    expect(await told(U.musicResp)).toEqual(["2/2"]);
    expect(await told(U.programResp)).toEqual([]);
  });
});

it("a team turned off shows no posts nor days, and tells nobody", async () => {
  await ask(30);
  await x.w.db.exec(`update public.teams set active=false where id='${music}'`);
  await answer(U.musicCollab, 30);
  expect(await stored()).toBe(0);
  for (const fn of ["team_day_posts", "team_asked_days"]) {
    await x.w.db.exec("savepoint s; set role authenticated");
    await x.w.db.query(
      `select set_config('request.jwt.claim.sub','${id(U.admin)}',false)`,
    );
    const error = await x.w.db
      .query(`select * from public.${fn}('${music}')`)
      .then(
        () => null,
        (e: { code: string }) => e.code,
      );
    await x.w.db.exec("rollback to savepoint s; reset role");
    expect(error, fn).toBe("42501");
  }
});

it("asked for the published day while the draft moved, closes when it is published", async () => {
  await x.w.db.exec(`
    insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
      values('${id(702)}','${org}','${meeting}',2,'${id(U.admin)}',now(),'Domingo 1',${day(17)},'10:00');
    update public.meetings set draft_revision_id='${id(702)}' where id='${meeting}';`);
  await ask(14);
  expect(await links()).toEqual([meeting]);
  expect(await mine(U.musicCollab)).toEqual([14]);
  await x.w.db.exec(`
    set session_replication_role = replica;
    update public.meetings set published_revision_id='${id(702)}',draft_revision_id=null,date=${day(17)} where id='${meeting}';
    reset session_replication_role;`);
  expect(await mine(U.musicCollab)).toEqual([]);
  expect(await changes(U.musicResp)).toEqual([
    { n: 14, change: "moved", to: 17 },
  ]);
});

it("a meeting that finished today asks no more, and did not change day", async () => {
  await meet(0, null);
  await ask(0);
  expect(await mine(U.musicCollab)).toEqual([0]);
  await x.w.db.exec(`
    set session_replication_role = replica;
    update public.meetings set status='finished' where id='${other}';
    reset session_replication_role;`);
  expect(await mine(U.musicCollab)).toEqual([]);
  expect(await changes(U.musicResp)).toEqual([]);
});
