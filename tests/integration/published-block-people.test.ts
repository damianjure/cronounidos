import { beforeAll, afterAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  block,
  createWorld,
  id,
  meeting,
  org,
  rev,
} from "../helpers/music-fixture";

// COMP-8 — the people printed on a published version are a copy taken when the
// version is published: reassigning later must not rewrite history.
let db: Db;
const assignmentId = id(900);
const names = async (u: number | null) =>
  (
    await as(
      db,
      u,
      `select person_name, role_name from public.published_block_people where block_id='${block}' order by sort_order`,
    )
  ).rows;

beforeAll(async () => {
  db = await createWorld();
  await db.exec(`
    insert into public.roles(id,org_id,name) values('${id(901)}','${org}','Predicador');
    insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,role_id,status)
      values('${assignmentId}','${org}','${meeting}','${block}','${id(U.assigned + 1000)}','${id(201)}','${id(901)}','confirmed');
    insert into public.block_assignment_links(org_id,block_id,assignment_id) values('${org}','${block}','${assignmentId}');
    update public.meeting_revisions set published_at=now() where id='${rev}';
    update public.meetings set published_revision_id='${rev}', status='published' where id='${meeting}';`);
});
afterAll(async () => await db.close());

describe("published people copy", () => {
  it("is written when the revision is published", async () => {
    expect(await names(U.admin)).toEqual([
      { person_name: "Persona N12", role_name: "Predicador" },
    ]);
  });
  it("keeps the published names after a reassignment or a rename", async () => {
    await db.exec(`
      update public.assignments set person_id='${id(U.admin + 1000)}' where id='${assignmentId}';
      update public.people set first_name='Cambiada' where id='${id(U.assigned + 1000)}';`);
    expect(await names(U.admin)).toEqual([
      { person_name: "Persona N12", role_name: "Predicador" },
    ]);
  });
  it("is readable by an area Responsable without the assign permission, not by a plain member or anon", async () => {
    expect(await names(U.musicResp)).toHaveLength(1);
    expect(await names(U.plain)).toEqual([]);
    await expect(names(null)).rejects.toThrow(/permission denied/);
  });
  it("is not readable from another organization", async () => {
    expect(await names(U.foreignResp)).toEqual([]);
  });
  it("is created once: a second publish attempt cannot duplicate it", async () => {
    await expect(
      db.exec(`select private.snapshot_published_people('${rev}')`),
    ).rejects.toThrow(/unique|duplicate/i);
    await expect(
      as(db, U.admin, `select private.snapshot_published_people('${rev}')`),
    ).rejects.toThrow(/permission denied/);
  });
  it("cannot be written by any API role", async () => {
    await expect(
      as(
        db,
        U.admin,
        `update public.published_block_people set person_name='x'`,
      ),
    ).rejects.toThrow();
    await expect(
      as(db, U.admin, `delete from public.published_block_people`),
    ).rejects.toThrow();
    await expect(
      as(
        db,
        U.admin,
        `insert into public.published_block_people(org_id,block_id,sort_order,person_name) values('${org}','${block}',9,'x')`,
      ),
    ).rejects.toThrow();
  });
});
