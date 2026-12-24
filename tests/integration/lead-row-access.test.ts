import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { World, U, id, org } from "../helpers/access-world";

// Owner decision 23/12/2026: every Responsable is in their own team's list, and
// that changes nobody's permissions. The world starts before the migrations, so
// the backfill runs over existing accounts.
let w: World;
const person = (user: number) => id(600 + user);
const listed = async (user: number) =>
  (
    await w.db.query<{ name: string; lead: boolean }>(
      `select t.name, tm.by_lead_role as lead from public.team_memberships tm join public.teams t on t.id=tm.team_id where tm.person_id='${person(user)}' order by 1`,
    )
  ).rows;
const save = (user: number, team: string, level: string | null) =>
  w.as(
    U.admin,
    `select public.save_member_access('${org}','${id(user)}','${person(user)}',null,'${JSON.stringify(level ? [{ team, level }] : [])}'::jsonb)`,
  );
const phone = async (viewer: number, of: number) =>
  (
    await w.as<{ phone: string }>(
      viewer,
      `select phone from public.person_contacts where person_id='${person(of)}'`,
    )
  ).rows.length;
const absence = (viewer: number, of: number) =>
  w
    .as(
      viewer,
      `select public.add_unavailability('${person(of)}',current_date+5,current_date+5)`,
    )
    .then(
      () => "allowed",
      (error: Error) => error.message,
    );
const inTeam = async (user: number, team: string) =>
  (
    await w.as<{ v: boolean }>(
      user,
      `select private.in_team('${org}','${team}') v`,
    )
  ).rows[0].v;

beforeAll(async () => {
  w = await World.create(0, "20270218124850");
  const { music, program } = w.teams;
  for (const u of [
    U.musicResp,
    U.other,
    U.musicCollab,
    U.programResp,
    U.plain,
    U.soundCollab,
  ])
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${person(u)}','${org}','F${u}','Ficticia');
       update public.profiles set person_id='${person(u)}',org_id='${org}' where user_id='${id(u)}'`,
    );
  await save(U.musicResp, music, "responsible");
  await save(U.other, music, "responsible");
  await save(U.musicCollab, music, "collaborator");
  await save(U.programResp, program, "responsible");
  // This one was already listed by hand before the change.
  await w.db.exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${music}','${person(U.other)}');
     insert into public.person_contacts(org_id,person_id,phone) values('${org}','${person(U.musicResp)}','+5491100000000'),('${org}','${person(U.other)}','+5491100000001')`,
  );
  await w.as(
    U.admin,
    `select public.set_member_faculty('${org}','${music}','${id(U.musicCollab)}','assign',true)`,
  );
  expect(await phone(U.other, U.musicResp)).toBe(0);
  expect(await phone(U.musicResp, U.other)).toBe(1);
  expect(await absence(U.musicCollab, U.musicResp)).toMatch(/Forbidden/);
  await w.applyFrom("20270218124850");
}, 120_000);
afterAll(async () => await w.db.close());

describe("listing the Responsables changes no permission", () => {
  it("lists the ones of today, Programa included, and marks only the new rows", async () => {
    expect(await listed(U.musicResp)).toEqual([{ name: "Música", lead: true }]);
    expect(await listed(U.programResp)).toEqual([
      { name: "Programa", lead: true },
    ]);
    expect(await listed(U.other)).toEqual([{ name: "Música", lead: false }]);
  });

  it("another Responsable still reads no phone, and keeps the one they had", async () => {
    expect(await phone(U.other, U.musicResp)).toBe(0);
    expect(await phone(U.musicResp, U.other)).toBe(1);
  });

  it("whoever may assign still loads no absence for a Responsable", async () => {
    expect(await absence(U.musicCollab, U.musicResp)).toMatch(/Forbidden/);
    // Their own days are theirs, as always.
    expect(await absence(U.musicResp, U.musicResp)).toBe("allowed");
  });

  it("nobody clears the mark through the API", async () => {
    await w.as(
      U.other,
      `update public.team_memberships set by_lead_role=false where person_id='${person(U.musicResp)}'`,
    );
    expect(await listed(U.musicResp)).toEqual([{ name: "Música", lead: true }]);
  });

  it("taking the role away takes the row and the team's access with it", async () => {
    await save(U.plain, w.teams.sound, "responsible");
    expect(await listed(U.plain)).toHaveLength(1);
    await save(U.plain, w.teams.sound, null);
    expect(await listed(U.plain)).toEqual([]);
    expect(await inTeam(U.plain, w.teams.sound)).toBe(false);
  });

  it("saving the same role again keeps the row; becoming Integrante makes it ordinary", async () => {
    await save(U.plain, w.teams.sound, "responsible");
    await save(U.plain, w.teams.sound, "responsible");
    expect(await listed(U.plain)).toEqual([{ name: "Sonido", lead: true }]);
    await save(U.plain, w.teams.sound, "collaborator");
    expect(await listed(U.plain)).toEqual([{ name: "Sonido", lead: false }]);
  });

  it("stepping down and then leaving opens nothing to anybody", async () => {
    const { sound } = w.teams;
    await save(U.soundCollab, sound, "responsible");
    await w.as(
      U.admin,
      `select public.set_team_responsible('${sound}','${id(U.soundCollab)}',false)`,
    );
    expect(await listed(U.soundCollab)).toEqual([
      { name: "Sonido", lead: true },
    ]);
    await save(U.soundCollab, sound, null);
    expect(await listed(U.soundCollab)).toEqual([]);
    expect(await inTeam(U.soundCollab, sound)).toBe(false);
  });

  it("stepping down does not list a Responsable who was not there", async () => {
    const { sound } = w.teams;
    await save(U.soundCollab, sound, "responsible");
    await w.db.exec(
      `delete from public.team_memberships where person_id='${person(U.soundCollab)}'`,
    );
    await w.as(
      U.admin,
      `select public.set_team_responsible('${sound}','${id(U.soundCollab)}',false)`,
    );
    expect(await listed(U.soundCollab)).toEqual([]);
    await save(U.soundCollab, sound, null);
  });

  it("changing the linked person takes the row of the previous one", async () => {
    const { sound } = w.teams;
    const link = (to: string | null) =>
      w.as(
        U.admin,
        `select public.link_member_person('${org}','${id(U.soundCollab)}',${to ? `'${to}'` : "null"})`,
      );
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${person(90)}','${org}','F90','Ficticia')`,
    );
    await save(U.soundCollab, sound, "responsible");
    await link(person(90));
    expect(await listed(U.soundCollab)).toEqual([]);
    expect(await listed(90)).toEqual([{ name: "Sonido", lead: true }]);
    await link(null);
    expect(await listed(90)).toEqual([]);
  });

  it("a row listed by role cannot be moved to somebody else", async () => {
    await expect(
      w.as(
        U.other,
        `update public.team_memberships set person_id='${person(U.plain)}' where person_id='${person(U.musicResp)}'`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });
});
