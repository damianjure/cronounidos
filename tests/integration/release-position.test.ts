import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { staffing } from "@/lib/staffing/model";
import { actor, createSeededDb, id, ids } from "./support/e20-db";

// «Quitar del puesto»: the post is left empty and the person is told, without
// writing that they could not. Users: 1 Admin, 4 Ana (Sonido, assigned),
// 5 leader of Sonido, 7 another church, 9 leader of Alabanza. Fictitious data.
const { org, sonido, role, ana, cris, meeting } = ids;
const revision = id(900),
  position = id(901),
  assignment = id(902);
let db: PGlite;
let as: ReturnType<typeof actor>["as"];

const version = async () =>
  (
    await db.query<{ version: number }>(
      `select version from public.meetings where id='${meeting}'`,
    )
  ).rows[0].version;
const release = async (
  user: number | null,
  over: { version?: number; expected?: string; status?: string } = {},
) =>
  as(
    user,
    `select public.release_meeting_position('${position}',${over.version ?? (await version())},'${over.expected ?? assignment}','${over.status ?? "confirmed"}',null)`,
  );
const holder = async () =>
  (
    await db.query<{ person_id: string }>(
      `select person_id from public.assignments where position_id='${position}' and replaced_by_id is null`,
    )
  ).rows.map((r) => r.person_id);
const notices = async () =>
  (
    await db.query<{ kind: string }>(
      `select kind::text from public.assignment_notifications where user_id='${id(4)}' order by created_at,kind`,
    )
  ).rows.map((r) => r.kind);
const post = async () => {
  const read = await as(
    5,
    `select public.get_meeting_staffing('${meeting}') v`,
  );
  return staffing.parse(read.rows[0].v).teams[0].positions[0];
};
const publish = () =>
  db.exec(
    `update public.meetings set published_revision_id='${revision}',status='published' where id='${meeting}'`,
  );

beforeAll(async () => {
  db = await createSeededDb();
  as = actor(db).as;
  await db.exec(`
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(5)}','read_people','${sonido}'),('${org}','${id(1)}','assign',null),('${org}','${id(1)}','read_people',null);
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${revision}','${org}','${meeting}',1,'${id(1)}',now()+interval '10 days','Domingo ficticio',current_date+10,'10:00');
update public.meeting_revisions set published_at=now() where id='${revision}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values('${position}','${org}','${meeting}','${sonido}','${role}','critical');`);
}, 120_000);
afterAll(() => db.close());
beforeEach(async () => {
  await db.exec(`
delete from public.live_replacements;
delete from public.swap_requests;
delete from public.assignment_events;
delete from public.assignment_notifications;
delete from private.assignment_notice_state;
delete from public.assignments;
update public.meetings set status='draft',published_revision_id=null,version=version+1 where id='${meeting}';
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status) values('${assignment}','${org}','${meeting}','${position}','${ana}','confirmed');`);
});

describe("releasing a post", () => {
  it("leaves it empty, keeps the answer and moves the meeting on", async () => {
    const before = await version();
    await release(5);
    expect(await holder()).toEqual([]);
    expect(await version()).toBe(before + 1);
    expect(
      (
        await db.query(
          `select status::text from public.assignments where id='${assignment}'`,
        )
      ).rows,
    ).toEqual([{ status: "confirmed" }]);
  });

  it("tells the history that the person was taken off, not replaced", async () => {
    await release(5);
    const seen = await post();
    expect(seen.assignment).toBeNull();
    expect(seen.history).toEqual([
      expect.objectContaining({
        personName: "Ana Ficticia",
        status: "confirmed",
        released: true,
        replacementName: null,
      }),
    ]);
  });

  it("notifies the person once if the meeting is published, never in a draft", async () => {
    await release(5);
    expect(await notices()).toEqual([]);
    await db.exec(
      `delete from public.assignment_events;delete from public.assignments;insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status) values('${assignment}','${org}','${meeting}','${position}','${ana}','confirmed')`,
    );
    await publish();
    expect(await notices()).toEqual(["assigned"]);
    await release(5);
    expect(await notices()).toEqual(["assigned", "removed"]);
  });

  it("the action history does not say that somebody answered", async () => {
    await release(5);
    const { rows } = await as(
      1,
      `select public.action_history('${org}',p_source=>'assignments') h`,
    );
    const [last] = (
      rows[0].h as { rows: { kind: string; detail: Record<string, unknown> }[] }
    ).rows.filter((r) => r.kind === "changed");
    expect(last.detail).toEqual({ released: true });
  });

  it("can be filled again, by somebody else or by the same person", async () => {
    await release(5);
    const next = async (person: string) =>
      as(
        5,
        `select public.staff_meeting_position('${position}',${await version()},'${person}',null,null,null)`,
      );
    await next(cris);
    expect(await holder()).toEqual([cris]);
    const history = (await post()).history;
    expect(history.map((h) => [h.personName, h.released])).toEqual(
      expect.arrayContaining([
        ["Ana Ficticia", true],
        ["Cris Ficticia", false],
      ]),
    );
    const cur = (
      await db.query<{ id: string; status: string }>(
        `select id,status::text from public.assignments where position_id='${position}' and replaced_by_id is null`,
      )
    ).rows[0];
    await release(5, { expected: cur.id, status: cur.status });
    await next(ana);
    expect(await holder()).toEqual([ana]);
  });

  it("after a replacement, whoever came before can still be saved", async () => {
    await as(
      5,
      `select public.staff_meeting_position('${position}',${await version()},'${cris}','${assignment}','confirmed',null)`,
    );
    const cur = (
      await db.query<{ id: string; status: string }>(
        `select id,status::text from public.assignments where position_id='${position}' and replaced_by_id is null`,
      )
    ).rows[0];
    await release(5, { expected: cur.id, status: cur.status });
    // The chain is checked again on any change of the first row.
    await db.exec(
      `update public.assignments set status='pending' where id='${assignment}'`,
    );
    expect(await holder()).toEqual([]);
  });

  it("closes what was still being asked about that post", async () => {
    await publish();
    await as(4, `select public.request_swap('${assignment}','${cris}',null)`);
    await db.exec(
      `insert into public.live_replacements(org_id,meeting_id,team_id,position_id,assignment_id,original_person_id,prior_status,requested_by) values('${org}','${meeting}','${sonido}','${position}','${assignment}','${ana}','confirmed','${id(4)}')`,
    );
    await release(5);
    for (const table of ["swap_requests", "live_replacements"])
      expect(
        (
          await db.query(
            `select status::text,decided_at is not null decided from public.${table}`,
          )
        ).rows,
      ).toEqual([{ status: "cancelled", decided: true }]);
  });

  it("closes an accepted live replacement: nobody covers that post now", async () => {
    await db.exec(
      `insert into public.live_replacements(org_id,meeting_id,team_id,position_id,assignment_id,original_person_id,prior_status,requested_by,status,replacement_assignment_id) values('${org}','${meeting}','${sonido}','${position}','${assignment}','${cris}','confirmed','${id(4)}','accepted','${assignment}')`,
    );
    await release(5);
    expect(
      (await db.query("select status from public.live_replacements")).rows,
    ).toEqual([{ status: "cancelled" }]);
  });

  it("the team is no longer «Listo», so marking it again tells Coordinación", async () => {
    await db.exec(
      `insert into private.team_ready_marks(org_id,meeting_id,team_id) values('${org}','${meeting}','${sonido}')`,
    );
    const state = async () =>
      (
        await db.query<{ state: string }>(
          `select state from private.team_ready_state('${meeting}','${sonido}')`,
        )
      ).rows[0].state;
    expect(await state()).toBe("ready");
    await release(5);
    expect(await state()).toBe("building");
  });

  it("only who may assign in that team can do it", async () => {
    for (const user of [4, 7, 8, 9])
      await expect(release(user)).rejects.toThrow(/Forbidden/);
    await expect(release(null)).rejects.toThrow(/permission denied/);
    // A post that does not exist answers the same as somebody else's.
    await expect(
      as(
        4,
        `select public.release_meeting_position('${id(998)}',1,'${assignment}','confirmed',null)`,
      ),
    ).rejects.toThrow(/Forbidden/);
    expect(await holder()).toEqual([ana]);
    await release(1);
    expect(await holder()).toEqual([]);
  });

  it("refuses a stale screen, an empty post and a closed meeting", async () => {
    const now = await version();
    for (const over of [
      { version: now - 1 },
      { expected: id(999) },
      { status: "pending" },
    ])
      await expect(release(5, over)).rejects.toThrow(/Staffing conflict/);
    await release(5);
    await expect(release(5)).rejects.toThrow(/Staffing conflict/);
    await expect(
      as(
        5,
        `select public.release_meeting_position('${position}',${await version()},null,null,null)`,
      ),
    ).rejects.toThrow(/Staffing conflict/);
    for (const status of ["cancelled", "finished"]) {
      await db.exec(
        `update public.meetings set status='${status}',published_revision_id='${revision}' where id='${meeting}'`,
      );
      await expect(release(5)).rejects.toThrow(/Meeting closed/);
    }
  });
});
