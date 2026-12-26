import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { World, U, id, org } from "../helpers/access-world";

// Meeting templates are managed by Admin and the Coordinador; an Integrante de
// Coordinación only picks them in «Nueva reunión». Fictitious data.
let w: World;
const template = id(700);
const MANAGERS = [
  ["Admin", U.admin],
  ["Coordinador", U.programResp],
] as const;
const OTHERS = [
  ["Integrante de Coordinación", U.programCollab],
  ["Responsable de otro equipo", U.musicResp],
  ["Pastor", U.pastor],
  ["another church's Admin", U.foreignAdmin],
] as const;
const stored = async () =>
  (
    await w.db.query<{ name: string }>(
      `select name from public.meeting_templates where org_id='${org}' order by name`,
    )
  ).rows.map((r) => r.name);
const insert = (user: number) =>
  w.as(
    user,
    `insert into public.meeting_templates(org_id,name,definition_json) values('${org}','Nueva','{"blocks":[]}')`,
  );
const rename = (user: number) =>
  w.as(
    user,
    `update public.meeting_templates set name='Cambiada' where id='${template}'`,
  );
const remove = (user: number) =>
  w.as(user, `delete from public.meeting_templates where id='${template}'`);
const see = async (user: number) =>
  (await w.as(user, "select id from public.meeting_templates")).rows.length;

beforeAll(async () => {
  w = await World.create();
  await w.save(U.programResp, null, [
    { team: w.teams.program, level: "responsible" },
  ]);
  await w.save(U.programCollab, null, [
    { team: w.teams.program, level: "collaborator" },
  ]);
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
}, 120_000);
afterAll(() => w.db.close());
beforeEach(() =>
  w.db.exec(
    `delete from public.meeting_templates;insert into public.meeting_templates(id,org_id,name,definition_json) values('${template}','${org}','Culto','{"blocks":[]}')`,
  ),
);

describe("who manages the meeting templates", () => {
  it.each(MANAGERS)("%s creates, changes and deletes", async (_name, user) => {
    await insert(user);
    await rename(user);
    expect(await stored()).toEqual(["Cambiada", "Nueva"]);
    await remove(user);
    expect(await stored()).toEqual(["Nueva"]);
  });

  it.each(OTHERS)("%s cannot touch them", async (_name, user) => {
    await expect(insert(user)).rejects.toThrow(/row-level security/);
    await rename(user);
    await remove(user);
    expect(await stored()).toEqual(["Culto"]);
  });

  it("an Integrante de Coordinación still reads them, to choose one", async () => {
    expect(await see(U.programCollab)).toBe(1);
    expect(await see(U.foreignAdmin)).toBe(0);
  });

  it("the tasks a template brings follow the same rule", async () => {
    const task = (user: number) =>
      w.as(
        user,
        `insert into public.template_area_tasks(org_id,template_id,team_id,title) values('${org}','${template}','${w.teams.music}','Afinar')`,
      );
    await expect(task(U.programCollab)).rejects.toThrow(/row-level security/);
    await task(U.programResp);
    const titles = async () =>
      (
        await w.db.query<{ title: string }>(
          "select title from public.template_area_tasks",
        )
      ).rows.map((r) => r.title);
    const change = `update public.template_area_tasks set title='Cambiada'`;
    for (const user of [U.programCollab, U.foreignAdmin]) {
      await w.as(user, change);
      await w.as(user, "delete from public.template_area_tasks");
      expect(await titles()).toEqual(["Afinar"]);
    }
    await w.as(U.programResp, change);
    expect(await titles()).toEqual(["Cambiada"]);
  });
});
