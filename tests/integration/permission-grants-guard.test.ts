import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Stage 1 of the 10/12 permissions plan: the "last admin" and "derived grants
// are not revoked by hand" rules live in the database, not only in the
// administration screen. Fictitious data.
let w: World;
const adminGrant = (user: number) =>
  `select id from public.permission_grants where org_id='${org}' and subject_user_id='${id(user)}' and permission='administer' and team_id is null`;

beforeAll(async () => {
  w = await World.create();
}, 120000);
afterAll(async () => {
  await w.db.close();
});

describe("last administrator", () => {
  it("cannot delete their own administer grant when they are the only admin", async () => {
    await expect(
      w.as(
        U.admin,
        `delete from public.permission_grants where id=(${adminGrant(U.admin)})`,
      ),
    ).rejects.toThrow(/last administrator/i);
    expect(await w.can(U.admin, "administer")).toBe(true);
  });

  it("cannot downgrade the only administer grant by update", async () => {
    // The update policy only reaches grants the caller made themself.
    await w.db.exec(
      `update public.permission_grants set granted_by='${id(U.admin)}' where id=(${adminGrant(U.admin)})`,
    );
    await expect(
      w.as(
        U.admin,
        `update public.permission_grants set permission='read_agenda' where id=(${adminGrant(U.admin)})`,
      ),
    ).rejects.toThrow(/last administrator/i);
    await expect(
      w.as(
        U.admin,
        `update public.permission_grants set team_id='${w.teams.music}' where id=(${adminGrant(U.admin)})`,
      ),
    ).rejects.toThrow(/last administrator/i);
    expect(await w.can(U.admin, "administer")).toBe(true);
  });

  it("does not count an administer grant of someone without an approved membership", async () => {
    await w.db.exec(
      `insert into public.memberships(org_id,user_id,status) values('${org}','${id(U.other)}','pending') on conflict (org_id,user_id) do update set status='pending';
       insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(U.other)}','administer')`,
    );
    await expect(
      w.as(
        U.admin,
        `delete from public.permission_grants where id=(${adminGrant(U.admin)})`,
      ),
    ).rejects.toThrow(/last administrator/i);
    await w.db.exec(
      `delete from public.permission_grants where subject_user_id='${id(U.other)}' and permission='administer'`,
    );
  });

  it("can step down when another approved administrator remains", async () => {
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(U.programCollab)}','administer')`,
    );
    await w.as(
      U.admin,
      `delete from public.permission_grants where id=(${adminGrant(U.admin)})`,
    );
    expect(await w.can(U.programCollab, "administer")).toBe(true);
    // Back to the starting point for the other tests.
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(U.admin)}','administer');
       delete from public.permission_grants where subject_user_id='${id(U.programCollab)}' and permission='administer'`,
    );
  });

  it("a manual grant for someone else is still created and deleted by an admin", async () => {
    await w.as(
      U.admin,
      `insert into public.permission_grants(org_id,subject_user_id,permission,granted_by) values('${org}','${id(U.plain)}','read_agenda','${id(U.admin)}')`,
    );
    const gone = await w.as(
      U.admin,
      `delete from public.permission_grants where org_id='${org}' and subject_user_id='${id(U.plain)}' and permission='read_agenda' and source is null returning id`,
    );
    expect(gone.rows).toHaveLength(1);
  });
});

describe("grants derived from an area role", () => {
  const derived = (user: number) =>
    `select id from public.permission_grants where org_id='${org}' and subject_user_id='${id(user)}' and source='area_role' limit 1`;

  it("cannot be inserted through the API", async () => {
    await expect(
      w.as(
        U.admin,
        `insert into public.permission_grants(org_id,subject_user_id,permission,granted_by,source) values('${org}','${id(U.plain)}','read_agenda','${id(U.admin)}','area_role')`,
      ),
    ).rejects.toThrow(/derived/i);
  });

  it("cannot be deleted or edited by hand", async () => {
    await w.save(U.musicCollab, null, [
      { team: w.teams.music, level: "responsible" },
    ]);
    expect(
      (await w.as(U.admin, `${derived(U.musicCollab)}`)).rows,
    ).toHaveLength(1);
    await expect(
      w.as(
        U.admin,
        `delete from public.permission_grants where id=(${derived(U.musicCollab)})`,
      ),
    ).rejects.toThrow(/derived/i);
    await expect(
      w.as(
        U.admin,
        `update public.permission_grants set source=null where id=(${derived(U.musicCollab)})`,
      ),
    ).rejects.toThrow(/derived/i);
    expect(
      (await w.as(U.admin, `${derived(U.musicCollab)}`)).rows,
    ).toHaveLength(1);
  });

  it("a manual grant cannot be relabeled as derived", async () => {
    await w.db.exec(
      `delete from public.permission_grants where org_id='${org}' and subject_user_id='${id(U.plain)}' and permission='read_agenda'`,
    );
    await w.as(
      U.admin,
      `insert into public.permission_grants(org_id,subject_user_id,permission,granted_by) values('${org}','${id(U.plain)}','read_agenda','${id(U.admin)}')`,
    );
    await expect(
      w.as(
        U.admin,
        `update public.permission_grants set source='area_role' where org_id='${org}' and subject_user_id='${id(U.plain)}' and permission='read_agenda'`,
      ),
    ).rejects.toThrow(/derived/i);
  });

  it("the access sync still adds and retires them", async () => {
    await w.save(U.musicCollab, null, []);
    expect(
      (await w.grants(U.musicCollab)).filter((g) => g !== "read_agenda"),
    ).toEqual([]);
    await w.save(U.musicCollab, null, [
      { team: w.teams.music, level: "responsible" },
    ]);
    expect((await w.grants(U.musicCollab)).length).toBeGreaterThan(0);
  });
});
