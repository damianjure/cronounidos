import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { P, U, e18World, id, org } from "../helpers/e18-world";

// Ficha 7 (owner, 29/12/2026): a person asks to join a team, the Responsable
// finds it, the person is told the answer and may ask again. Fictitious data.
let x: Awaited<ReturnType<typeof e18World>>;
type Waiting = {
  id: string;
  personName: string;
  teamId: string;
  teamName: string;
  askedBy: string | null;
  note: string | null;
};
type Info = {
  requested: string[];
  declined: string[];
  member: string[];
  waiting: Record<string, string[]>;
} | null;
const submit = (teams: string[], note = "", who: number = U.plain) =>
  x.w
    .as<{ n: number }>(
      who,
      `select public.submit_my_team_requests('${org}',array[${teams.map((t) => `'${t}'`)}]::uuid[],'${note}') n`,
    )
    .then((r) => r.rows[0].n);
const waiting = async (who: number | null) =>
  (
    await x.w.as<Waiting>(
      who,
      `select * from public.join_requests_to_answer('${org}')`,
    )
  ).rows;
const info = async (who: number = U.plain) =>
  (await x.w.as<{ v: Info }>(who, `select public.my_team_invitation() v`))
    .rows[0].v;
const resolve = (who: number, request: string, yes: boolean) =>
  x.outcome(who, `select public.resolve_team_request('${request}',${yes})`);
const told = async () =>
  (
    await x.w.db.query<{
      user_id: string;
      kind: string;
      payload_json: Record<string, unknown>;
    }>(
      `select user_id,kind::text,payload_json from public.assignment_notifications where kind::text like 'join_request%'`,
    )
  ).rows;
const idOf = async (team: string) =>
  (
    await x.w.db.query<{ id: string }>(
      `select id from public.team_join_requests where team_id='${team}' and user_id='${id(U.plain)}'`,
    )
  ).rows[0].id;

beforeAll(async () => {
  x = await e18World();
  await x.w.db.exec(`
    insert into public.directory_access_requests(org_id,person_id,email,requested_role,area_levels,status,user_id,created_by,invited_at,expires_at)
      values ('${org}','${P.plain}','ana@example.invalid',null,'[]'::jsonb,'approved','${id(U.plain)}','${id(U.admin)}',now(),now()+interval '30 days');
    insert into public.teams(id,org_id,name) values ('${id(960)}','${org}','Traslados');
    insert into public.people(id,org_id,first_name,last_name) values ('${id(650)}','${org}','Paula','Ferreyra');
    update public.profiles set person_id='${id(650)}',org_id='${org}' where user_id='${id(U.soundResp)}'`);
});
afterAll(async () => await x.w.db.close());
beforeEach(async () => {
  await x.w.db.exec(
    `update public.memberships set status='approved' where user_id in ('${id(U.plain)}','${id(U.soundResp)}'); delete from public.assignment_notifications; delete from public.invitation_team_offers; delete from public.team_join_requests;
     delete from public.team_memberships where person_id='${P.plain}'; delete from public.area_roles where user_id='${id(U.plain)}'`,
  );
});

it("the Responsable of the team finds it with the note; nobody else does", async () => {
  await submit([x.teams.sound], "Quiero aprender la consola");
  expect(await waiting(U.soundResp)).toEqual([
    {
      id: await idOf(x.teams.sound),
      personName: "Ana Demo",
      teamId: x.teams.sound,
      teamName: expect.any(String),
      askedBy: null,
      note: "Quiero aprender la consola",
    },
  ]);
  // Admin may still answer it in Personas, but it is not theirs to answer.
  for (const who of [U.admin, U.musicResp, U.soundCollab, U.plain])
    expect(await waiting(who)).toEqual([]);
  await expect(waiting(null)).rejects.toThrow(/permission denied/);
});
it("a team with no Responsable: Admin finds it", async () => {
  await submit([id(960)]);
  expect((await waiting(U.admin)).map((r) => r.teamName)).toEqual([
    "Traslados",
  ]);
  for (const who of [U.musicResp, U.programResp, U.plain])
    expect(await waiting(who)).toEqual([]);
});
it("asked by another Responsable: it says who, and not to who asked", async () => {
  await x.w.as(
    U.musicResp,
    `select public.request_team_for_person('${org}','${P.musicCollab}','${x.teams.sound}','')`,
  );
  expect(await waiting(U.soundResp)).toMatchObject([
    { personName: "Sofía Demo", askedBy: "Marta Demo" },
  ]);
  expect(await waiting(U.musicResp)).toEqual([]);
});
it("asked by the only Responsable of that same team: Admin finds it", async () => {
  await x.w.db.exec(
    `insert into public.team_join_requests(org_id,team_id,person_id,user_id,requested_by) values('${org}','${x.teams.sound}','${P.musicCollab}','${id(U.musicCollab)}','${id(U.soundResp)}')`,
  );
  expect(await waiting(U.soundResp)).toEqual([]);
  expect(await waiting(U.admin)).toHaveLength(1);
});
it("a suspended Responsable reads nothing and Admin answers instead", async () => {
  await submit([x.teams.sound]);
  const set = (status: string) =>
    x.w.db.exec(
      `update public.memberships set status='${status}' where user_id='${id(U.soundResp)}'`,
    );
  await set("suspended");
  expect(await waiting(U.soundResp)).toEqual([]);
  expect(await waiting(U.admin)).toHaveLength(1);
  await set("approved");
});
it("while it waits, the person sees who answers", async () => {
  await submit([x.teams.sound, id(960)]);
  const mine = await info();
  expect(mine!.requested.sort()).toEqual([x.teams.sound, id(960)].sort());
  expect(mine!.declined).toEqual([]);
  expect(mine!.waiting).toEqual({
    [x.teams.sound]: ["Paula"],
    [id(960)]: [],
  });
});
it("no: only the person is told, sees it in the account and may ask again at once", async () => {
  await submit([x.teams.sound], "Nota privada");
  const request = await idOf(x.teams.sound);
  expect(await resolve(U.soundResp, request, false)).toBe("ALLOWED");
  const rows = await told();
  expect(rows).toEqual([
    {
      user_id: id(U.plain),
      kind: "join_request_declined",
      payload_json: expect.objectContaining({
        mine: true,
        person: "Paula Ferreyra",
        team: expect.any(String),
      }),
    },
  ]);
  expect(JSON.stringify(rows)).not.toContain("Nota privada");
  expect(await info()).toMatchObject({
    requested: [],
    declined: [x.teams.sound],
  });
  // Asking another team does not ask this one again.
  await submit([id(960)]);
  expect((await info())!.declined).toEqual([x.teams.sound]);
  expect(await submit([x.teams.sound, id(960)], "Otra vez")).toBe(1);
  expect(await info()).toMatchObject({ declined: [] });
  expect(await waiting(U.soundResp)).toMatchObject([{ note: "Otra vez" }]);
});
it("yes: only the person is told and they take part", async () => {
  await submit([x.teams.sound]);
  expect(await resolve(U.soundResp, await idOf(x.teams.sound), true)).toBe(
    "ALLOWED",
  );
  expect(await told()).toMatchObject([
    {
      user_id: id(U.plain),
      kind: "join_request_accepted",
      payload_json: { mine: true, person: "Paula Ferreyra" },
    },
  ]);
  expect(await info()).toMatchObject({
    member: [x.teams.sound],
    declined: [],
    requested: [],
  });
});
it("what somebody else asked and was refused is not shown as the person's own no", async () => {
  await x.w.db.exec(
    `insert into public.team_join_requests(org_id,team_id,person_id,user_id,status,requested_by) values('${org}','${x.teams.sound}','${P.plain}','${id(U.plain)}','rejected','${id(U.musicResp)}')`,
  );
  expect((await info())!.declined).toEqual([]);
});
it("the time to accept the invitation does not take the state away from who already joined", async () => {
  await submit([x.teams.sound]);
  await resolve(U.soundResp, await idOf(x.teams.sound), false);
  const lapse = (when: string) =>
    x.w.db.exec(
      `update public.directory_access_requests set expires_at=${when} where user_id='${id(U.plain)}'`,
    );
  await lapse("now()-interval '1 day'");
  expect((await info())!.declined).toEqual([x.teams.sound]);
  expect(await submit([x.teams.sound])).toBe(1);
  // Somebody who is no longer approved gets nothing from an old invitation.
  await x.w.db.exec(
    `update public.memberships set status='suspended' where user_id='${id(U.plain)}'`,
  );
  expect(await info()).toBeNull();
  await expect(submit([x.teams.sound])).rejects.toThrow();
  await x.w.db.exec(
    `update public.memberships set status='approved' where user_id='${id(U.plain)}'`,
  );
  await lapse("now()+interval '30 days'");
});
it("nothing is listed to another organization", async () => {
  await submit([x.teams.sound]);
  for (const who of [U.foreignAdmin, U.foreignResp])
    expect(await waiting(who)).toEqual([]);
});
it("when the only Responsable is who asked, the person sees that Admin answers", async () => {
  await x.w.db.exec(
    `insert into public.team_join_requests(org_id,team_id,person_id,user_id,requested_by) values('${org}','${x.teams.sound}','${P.plain}','${id(U.plain)}','${id(U.soundResp)}')`,
  );
  expect((await info())!.waiting).toEqual({ [x.teams.sound]: [] });
});
it("an account linked to another person after the invitation asks as that person and stays linked", async () => {
  await submit([x.teams.sound]);
  await resolve(U.soundResp, await idOf(x.teams.sound), false);
  await x.w.db.exec(`
    insert into public.people(id,org_id,first_name,last_name) values ('${id(651)}','${org}','Ana','Corregida') on conflict do nothing;
    update public.profiles set person_id='${id(651)}' where user_id='${id(U.plain)}'`);
  await submit([x.teams.sound]);
  expect((await waiting(U.soundResp)).map((r) => r.personName)).toEqual([
    "Ana Corregida",
  ]);
  expect(await resolve(U.soundResp, await idOf(x.teams.sound), true)).toBe(
    "ALLOWED",
  );
  const { rows } = await x.w.db.query<{ person_id: string }>(
    `select person_id from public.profiles where user_id='${id(U.plain)}'`,
  );
  expect(rows[0].person_id).toBe(id(651));
  expect((await info())!.member).toEqual([x.teams.sound]);
  await x.w.db.exec(`
    delete from public.team_memberships where person_id='${id(651)}';
    update public.profiles set person_id='${P.plain}' where user_id='${id(U.plain)}'`);
});
it("nobody finds their own request, not even leading that team: Admin answers", async () => {
  await x.w.db.exec(
    `insert into public.team_join_requests(org_id,team_id,person_id,user_id) values('${org}','${x.teams.sound}','${id(650)}','${id(U.soundResp)}')`,
  );
  expect(await waiting(U.soundResp)).toEqual([]);
  expect((await waiting(U.admin)).map((r) => r.personName)).toEqual([
    "Paula Ferreyra",
  ]);
});
