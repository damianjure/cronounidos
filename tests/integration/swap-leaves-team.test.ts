import { readdirSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actor, createSeededDb, id, ids } from "./support/e20-db";

// T5 (S14): a pending swap request stops being pending when the person leaves
// the team. Users: 1 Admin, 4 Ana (Sonido, assigned), 5 leader of Sonido.
// Cris (also in Sonido) is the proposed replacement. Fictitious data.
const { org, sonido, alabanza, role, ana, cris, meeting } = ids;
const revision = id(900),
  position = id(901),
  assignment = id(902);
let db: PGlite;
let as: ReturnType<typeof actor>["as"];

const swap = async () =>
  (
    await db.query<{ status: string; decided: boolean }>(
      "select status::text,decided_at is not null decided from public.swap_requests order by created_at desc limit 1",
    )
  ).rows[0];
const current = async () =>
  (
    await db.query<{ person_id: string; status: string }>(
      `select person_id,status::text from public.assignments where position_id='${position}' and replaced_by_id is null`,
    )
  ).rows[0];
const leave = (person: string, team = sonido) =>
  db.exec(
    `delete from public.team_memberships where team_id='${team}' and person_id='${person}'`,
  );
const remove = (person: string, team = sonido) =>
  as(1, `select public.remove_team_member('${org}','${team}','${person}')`);
const request = async () =>
  (
    await as(
      4,
      `select public.request_swap('${assignment}','${cris}',null) request`,
    )
  ).rows[0].request as string;
const pending = { status: "pending", decided: false };
const cancelled = { status: "cancelled", decided: true };

beforeAll(async () => {
  db = await createSeededDb();
  as = actor(db).as;
  await db.exec(`
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(5)}','read_people','${sonido}'),('${org}','${id(1)}','assign',null),('${org}','${id(1)}','read_people',null);
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${revision}','${org}','${meeting}',1,'${id(1)}',now()+interval '10 days','Domingo ficticio',current_date+10,'10:00');
update public.meeting_revisions set published_at=now() where id='${revision}';
update public.meetings set published_revision_id='${revision}',status='published' where id='${meeting}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values('${position}','${org}','${meeting}','${sonido}','${role}','critical');`);
}, 120_000);
afterAll(async () => await db.close());
beforeEach(async () => {
  await db.exec(`
delete from public.swap_requests;
delete from public.rehearsal_invitation_events;
delete from public.rehearsal_invitations;
delete from public.assignment_events;
delete from public.assignment_notifications;
delete from public.assignments where replaced_by_id is null;
delete from public.assignments;
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${sonido}','${ana}'),('${org}','${sonido}','${cris}'),('${org}','${alabanza}','${cris}') on conflict do nothing;
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status) values('${assignment}','${org}','${meeting}','${position}','${ana}','confirmed');`);
});

describe("a swap whose person leaves the team", () => {
  it("is cancelled when the proposed person is removed; the post is untouched", async () => {
    await request();
    await remove(cris);
    expect(await swap()).toEqual(cancelled);
    expect(await current()).toEqual({ person_id: ana, status: "confirmed" });
  });

  it("is cancelled when the requester is removed", async () => {
    await request();
    await remove(ana);
    expect(await swap()).toEqual(cancelled);
    expect(await current()).toEqual({ person_id: ana, status: "unavailable" });
  });

  it("is cancelled when a team is withdrawn from the rehearsal", async () => {
    await request();
    await db.exec(`
insert into public.rehearsal_invitations(id,org_id,meeting_id,team_id,status,invited_by) values('${id(910)}','${org}','${meeting}','${sonido}','accepted','${id(1)}');
select private.take_team_off_rehearsal('${id(910)}',false);`);
    expect(await swap()).toEqual(cancelled);
  });
});

describe("a post answered «No puedo» after its holder left the list", () => {
  it("cancels the request, which could not be approved any more", async () => {
    await request();
    await leave(ana);
    expect(await swap()).toEqual(pending);
    await db.exec(
      `update public.assignments set status='unavailable' where id='${assignment}'`,
    );
    expect(await swap()).toEqual(cancelled);
  });
});

describe("a swap that can still be approved", () => {
  it("stays pending through «No puedo» and is approved", async () => {
    await db.exec(
      `update public.assignments set status='unavailable' where id='${assignment}'`,
    );
    const r = await request();
    await remove(cris, alabanza);
    expect(await swap()).toEqual(pending);
    await as(5, `select public.decide_swap('${r}',true)`);
    expect(await current()).toEqual({ person_id: cris, status: "pending" });
  });

  it("stays pending when a row is deleted and written again in one save", async () => {
    await request();
    await db.exec(
      `begin;delete from public.team_memberships where team_id='${sonido}' and person_id='${cris}';
       insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${sonido}','${cris}');commit`,
    );
    expect(await swap()).toEqual(pending);
  });

  it("stays pending when the requester still holds the post", async () => {
    // The path where a list row leaves with a role: the post stays confirmed.
    const r = await request();
    await leave(ana);
    expect(await swap()).toEqual(pending);
    await as(5, `select public.decide_swap('${r}',true)`);
    expect(await current()).toEqual({ person_id: cris, status: "pending" });
  });
});

describe("rows already in that state", () => {
  it("are cancelled once by the migration, and only those", async () => {
    const dir = "supabase/migrations";
    const file = readdirSync(dir).find((f) =>
      f.endsWith("_swap_leaves_with_team.sql"),
    )!;
    const sql = readFileSync(`${dir}/${file}`, "utf8");
    await request();
    await db.exec(
      "alter table public.team_memberships disable trigger swap_leaves_with_team",
    );
    await leave(cris);
    expect(await swap()).toEqual(pending);
    await db.exec(sql);
    expect(await swap()).toEqual(cancelled);
    await db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${sonido}','${cris}')`,
    );
    await request();
    await db.exec(sql);
    expect(await swap()).toEqual(pending);
  });
});
