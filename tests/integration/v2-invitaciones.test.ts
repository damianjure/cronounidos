import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 stage 3: invitations. Who may invite what, the lifecycle for people who
// are not administrators, Administración by invitation, an invitation to an
// account that already exists, and the one-use link for Integrantes.
let w: World;
let t: Record<string, string>;
const person = (n: number) => id(2000 + n);
const user = (n: number) => id(3000 + n);
const mail = (n: number) => `u${n}@example.invalid`;

async function newUser(n: number, verified = true, status = "pending") {
  await w.db.exec(
    `insert into auth.users(id,email,email_confirmed_at) values('${user(n)}','${mail(n)}',${verified ? "now()" : "null"});
     update public.profiles set first_name='Persona',last_name='N${n}',display_name='Persona N${n}' where user_id='${user(n)}';
     insert into public.memberships(org_id,user_id,status) values('${org}','${user(n)}','${status}');`,
  );
}
async function newPerson(n: number, ...teams: string[]) {
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${person(n)}','${org}','Persona','N${n}');
     ${teams.map((team) => `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${person(n)}');`).join("")}`,
  );
}
const levels = (...l: [string, string][]) =>
  JSON.stringify(l.map(([team, level]) => ({ team, level })));
const asUser = <T = Record<string, unknown>>(
  n: number | null,
  sql: string,
  raw = false,
) => {
  // Accounts of this file are id(3000+n); the world's users are id(n).
  const sub = n === null ? null : raw ? id(n) : user(n);
  return w.db
    .exec(
      `set role ${sub === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${sub ?? ""}',false)`,
    )
    .then(async () => {
      try {
        return await w.db.query<T>(sql);
      } finally {
        await w.db.exec(
          "reset role;select set_config('request.jwt.claim.sub','',false)",
        );
      }
    });
};
const invite = async (
  by: number,
  p: number,
  email: string | null,
  special: string | null,
  lv: string,
) =>
  (
    await w.as<{ r: string }>(
      by,
      `select public.invite_person_access('${org}','${person(p)}',${email ? `'${email}'` : "null"},${special ? `'${special}'` : "null"},'${lv}'::jsonb) r`,
    )
  ).rows[0].r;
/** The invitation's own lifecycle as `by`: reserve the send, then register the account. */
async function send(by: number, req: string, account: number) {
  const claimed = (
    await w.as<{ r: { attemptId: string } }>(
      by,
      `select public.claim_directory_invitation('${org}','${req}') r`,
    )
  ).rows[0].r;
  return (
    await w.as<{ r: boolean }>(
      by,
      `select public.finish_directory_invitation('${org}','${req}','${claimed.attemptId}','${user(account)}',true) r`,
    )
  ).rows[0].r;
}
const claim = async (n: number) =>
  (
    await asUser<{
      r: { approved: boolean; reason?: string; linked?: boolean };
    }>(n, "select public.claim_my_invitation() r")
  ).rows[0].r;
const status = async (req: string) =>
  (
    await w.db.query<{ status: string }>(
      `select status from public.directory_access_requests where id='${req}'`,
    )
  ).rows[0].status;
const rolesOf = async (n: number) =>
  (
    await w.db.query<{ k: string }>(
      `select (case team_id when '${t.music}' then 'music' when '${t.sound}' then 'sound' when '${t.program}' then 'program' else team_id::text end)||':'||level k from public.area_roles where user_id='${user(n)}' order by 1`,
    )
  ).rows.map((r) => r.k);
const offerRows = async (n: number) =>
  (
    await w.db.query<{ team: string; created_by: string; status: string }>(
      `select case team_id when '${t.music}' then 'music' when '${t.sound}' then 'sound' when '${t.program}' then 'program' end team, created_by::text, status from public.invitation_team_offers where user_id='${user(n)}' order by 1`,
    )
  ).rows;
const has = async (n: number, table: string) =>
  (await w.db.query(`select 1 from public.${table} where user_id='${user(n)}'`))
    .rows.length > 0;

beforeAll(async () => {
  w = await World.create();
  t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.programCollab, null, [
    { team: t.program, level: "collaborator" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
});
afterAll(async () => await w.db.close());

describe("who invites what", () => {
  it("Administración invites any access, including Administración", async () => {
    await newPerson(1, t.music);
    await newPerson(2);
    await newPerson(3);
    expect(await invite(U.admin, 1, mail(1), "admin", "[]")).toBeTruthy();
    expect(
      await invite(
        U.admin,
        2,
        mail(2),
        null,
        levels([t.program, "responsible"]),
      ),
    ).toBeTruthy();
    expect(
      await invite(
        U.admin,
        3,
        mail(3),
        "consulta",
        levels([t.music, "responsible"]),
      ),
    ).toBeTruthy();
  });

  it("Coordinación invites Integrantes of the teams it runs, its own Integrantes and Pastor; elsewhere the team confirms, and a Responsable only Admin", async () => {
    const managed = id(910);
    await w.db.exec(
      `insert into public.teams(id,org_id,name,program_managed) values('${managed}','${org}','Acogida',true)`,
    );
    const alone = id(911);
    await w.db.exec(
      `insert into public.teams(id,org_id,name,program_managed) values('${alone}','${org}','Café',true)`,
    );
    for (const [p, special, lv] of [
      [10, null, levels([alone, "collaborator"])],
      [12, null, levels([t.program, "collaborator"])],
      [13, "consulta", "[]"],
      [14, "consulta", levels([alone, "collaborator"])],
    ] as const) {
      await newPerson(p);
      expect(await invite(U.programResp, p, mail(p), special, lv)).toBeTruthy();
    }
    // 29/12/2026: a team that has a Responsable, or that Coordinación does not run.
    await newPerson(15);
    for (const [special, lv] of [
      [null, levels([t.music, "collaborator"])],
      [null, levels([t.sound, "collaborator"])],
      ["consulta", levels([t.music, "collaborator"])],
      [null, levels([alone, "collaborator"], [t.music, "collaborator"])],
    ] as const)
      await expect(
        invite(U.programResp, 15, mail(15), special, lv),
      ).rejects.toThrow(/Team confirmation required/);
    // Only Admin names who leads a team (owner decision 29/12/2026).
    await newPerson(11);
    const lead = levels([managed, "responsible"]);
    await expect(
      invite(U.programResp, 11, mail(11), null, lead),
    ).rejects.toThrow(/Forbidden/);
    expect(await invite(U.admin, 11, mail(11), null, lead)).toBeTruthy();
  });

  it("Responsable de Programa cannot invite Administración, production or Responsable de Programa", async () => {
    for (const [p, special, lv] of [
      [20, "admin", "[]"],
      [21, "production", "[]"],
      [22, null, levels([t.program, "responsible"])],
      [23, "admin", levels([t.music, "collaborator"])],
      [24, null, levels([t.sound, "responsible"])],
    ] as const) {
      await newPerson(p);
      await expect(
        invite(U.programResp, p, mail(p), special, lv),
      ).rejects.toThrow();
    }
  });

  it("Responsable de equipo invites Integrantes of their own team, nothing else", async () => {
    await newPerson(30, t.music);
    await newPerson(31, t.music, t.sound);
    expect(
      await invite(
        U.musicResp,
        30,
        mail(30),
        null,
        levels([t.music, "collaborator"]),
      ),
    ).toBeTruthy();
    expect(
      await invite(
        U.musicResp,
        31,
        mail(31),
        null,
        levels([t.music, "collaborator"]),
      ),
    ).toBeTruthy();
  });

  it("Responsable de equipo cannot invite another team, a Responsable, a Pastor or someone outside their nómina", async () => {
    await newPerson(40, t.sound);
    await newPerson(41, t.music);
    await newPerson(42);
    const cases: [number, string | null, string][] = [
      [40, null, levels([t.sound, "collaborator"])], // other team
      [41, null, levels([t.music, "responsible"])], // Responsable
      [41, "consulta", levels([t.music, "collaborator"])], // Pastor
      [41, "admin", "[]"],
      [41, null, levels([t.music, "collaborator"], [t.sound, "collaborator"])],
      [41, null, "[]"], // no team
      [42, null, levels([t.music, "collaborator"])], // not in the nómina
      [40, null, levels([t.program, "collaborator"])],
    ];
    for (const [p, special, lv] of cases)
      await expect(
        invite(U.musicResp, p, mail(p), special, lv),
      ).rejects.toThrow();
  });

  it("another team's Responsable cannot invite a person of my nómina, even to their own team; an unknown person is refused", async () => {
    await newPerson(140, t.music);
    await expect(
      invite(
        U.soundResp,
        140,
        mail(140),
        null,
        levels([t.music, "collaborator"]),
      ),
    ).rejects.toThrow();
    await expect(
      invite(
        U.soundResp,
        140,
        mail(140),
        null,
        levels([t.sound, "collaborator"]),
      ),
    ).rejects.toThrow();
    await expect(
      invite(
        U.musicResp,
        9999,
        mail(140),
        null,
        levels([t.music, "collaborator"]),
      ),
    ).rejects.toThrow();
  });

  it("a Responsable cannot re-invite someone whose invitation is still in progress", async () => {
    await newPerson(141, t.music);
    const req = await invite(
      U.musicResp,
      141,
      mail(141),
      null,
      levels([t.music, "collaborator"]),
    );
    await w.db.exec(
      `update public.directory_access_requests set status='pending' where id='${req}'`,
    );
    await expect(
      invite(
        U.musicResp,
        141,
        mail(141),
        null,
        levels([t.music, "collaborator"]),
      ),
    ).rejects.toThrow(/in progress/);
  });

  it("Integrante, Integrante de Programa, Pastor and outsiders cannot invite", async () => {
    await newPerson(50, t.music);
    for (const by of [U.musicCollab, U.programCollab, U.pastor, U.plain])
      await expect(
        invite(by, 50, mail(50), null, levels([t.music, "collaborator"])),
      ).rejects.toThrow();
    await expect(
      w.as(
        null,
        `select public.invite_person_access('${org}','${person(50)}','x@example.invalid',null,'[]'::jsonb)`,
      ),
    ).rejects.toThrow();
  });

  it("nobody invites into another organization", async () => {
    await expect(
      w.as(
        U.foreignAdmin,
        `select public.invite_person_access('${org}','${person(50)}','x@example.invalid',null,'[]'::jsonb)`,
      ),
    ).rejects.toThrow();
  });

  it("only Administración writes the table directly", async () => {
    await expect(
      w.as(
        U.programResp,
        `insert into public.directory_access_requests(org_id,person_id,email,special_role,area_levels,created_by) values('${org}','${person(50)}','z@example.invalid','admin','[]','${id(U.programResp)}')`,
      ),
    ).rejects.toThrow();
  });

  it("each person reads only the invitations they can manage", async () => {
    const rows = async (by: number) =>
      (
        await w.as<{ p: string }>(
          by,
          "select person_id::text p from public.directory_access_requests",
        )
      ).rows.map((r) => r.p);
    const mine = await rows(U.musicResp);
    expect(mine).toContain(person(30));
    expect(mine).not.toContain(person(1)); // admin invitation
    expect(mine).not.toContain(person(10)); // Programa's
    expect((await rows(U.soundResp)).length).toBe(0);
    expect((await rows(U.musicCollab)).length).toBe(0);
    expect((await rows(U.programResp)).length).toBeGreaterThan(0);
    expect(await rows(U.programResp)).not.toContain(person(1));
    expect((await rows(U.admin)).length).toBeGreaterThan(5);
  });

  it("re-inviting someone whose invitation is still pending is refused; a cancelled one is renewed as a draft", async () => {
    await newPerson(60, t.music);
    const first = await invite(
      U.musicResp,
      60,
      mail(60),
      null,
      levels([t.music, "collaborator"]),
    );
    await newUser(60);
    expect(await send(U.musicResp, first, 60)).toBe(true);
    await expect(
      invite(
        U.musicResp,
        60,
        mail(60),
        null,
        levels([t.music, "collaborator"]),
      ),
    ).rejects.toThrow();
    await w.as(
      U.musicResp,
      `select public.cancel_directory_invitation('${org}','${first}')`,
    );
    const again = await invite(
      U.musicResp,
      60,
      mail(60),
      null,
      levels([t.music, "collaborator"]),
    );
    expect(again).toBe(first);
    expect(await status(again)).toBe("draft");
  });
});

describe("the lifecycle for those who invite without being administrators", () => {
  it("a Responsable sends, cancels and renews their own invitation, and nobody else's", async () => {
    await newPerson(70, t.music);
    const req = await invite(
      U.musicResp,
      70,
      mail(70),
      null,
      levels([t.music, "collaborator"]),
    );
    await newUser(70);
    expect(await send(U.musicResp, req, 70)).toBe(true);
    expect(await status(req)).toBe("pending");
    expect(
      (
        await w.as<{ r: boolean }>(
          U.musicResp,
          `select public.renew_directory_invitation('${org}','${req}') r`,
        )
      ).rows[0].r,
    ).toBe(true);
    // A Responsable of another team and an Integrante cannot touch it.
    for (const by of [U.soundResp, U.musicCollab, U.pastor])
      for (const fn of [
        "cancel_directory_invitation",
        "renew_directory_invitation",
        "claim_directory_invitation",
      ])
        await expect(
          w.as(by, `select public.${fn}('${org}','${req}')`),
        ).rejects.toThrow();
    expect(await status(req)).toBe("pending");
    expect(
      (
        await w.as<{ r: boolean }>(
          U.musicResp,
          `select public.cancel_directory_invitation('${org}','${req}') r`,
        )
      ).rows[0].r,
    ).toBe(true);
    expect(await status(req)).toBe("cancelled");
  });

  it("registering the account must be the invited email", async () => {
    await newPerson(71, t.music);
    const req = await invite(
      U.musicResp,
      71,
      mail(71),
      null,
      levels([t.music, "collaborator"]),
    );
    const claimed = (
      await w.as<{ r: { attemptId: string } }>(
        U.musicResp,
        `select public.claim_directory_invitation('${org}','${req}') r`,
      )
    ).rows[0].r;
    await newUser(72); // another account, another email
    await expect(
      w.as(
        U.musicResp,
        `select public.finish_directory_invitation('${org}','${req}','${claimed.attemptId}','${user(72)}',true)`,
      ),
    ).rejects.toThrow();
    expect(await status(req)).toBe("sending");
  });

  it("the person gets 30 days from the moment it is registered", async () => {
    await newPerson(73, t.music);
    const req = await invite(
      U.musicResp,
      73,
      mail(73),
      null,
      levels([t.music, "collaborator"]),
    );
    await newUser(73);
    await send(U.musicResp, req, 73);
    const row = (
      await w.db.query<{ days: number }>(
        `select round(extract(epoch from expires_at-invited_at)/86400)::int days from public.directory_access_requests where id='${req}'`,
      )
    ).rows[0];
    expect(row.days).toBe(30);
  });
});

describe("claiming an invitation", () => {
  it("a team Responsable's invitation leaves that Integrante an offer attributed to the inviter, not access", async () => {
    await newPerson(80, t.music);
    const req = await invite(
      U.musicResp,
      80,
      mail(80),
      null,
      levels([t.music, "collaborator"]),
    );
    await newUser(80);
    await send(U.musicResp, req, 80);
    expect(await claim(80)).toMatchObject({ approved: true });
    expect(await status(req)).toBe("approved");
    // E16: the team is an offer attributed to the inviter, not access.
    expect(await rolesOf(80)).toEqual([]);
    expect(await offerRows(80)).toEqual([
      { team: "music", created_by: id(U.musicResp), status: "pending" },
    ]);
  });

  it("Administración by invitation enters directly and gets control, attributed to the administrator", async () => {
    await newPerson(81);
    const req = await invite(U.admin, 81, mail(81), "admin", "[]");
    await newUser(81);
    await send(U.admin, req, 81);
    expect(await claim(81)).toMatchObject({ approved: true });
    const g = await w.db.query<{ permission: string }>(
      `select permission::text from public.permission_grants where subject_user_id='${user(81)}' and permission='administer' and team_id is null`,
    );
    expect(g.rows.length).toBe(1);
    expect(await status(req)).toBe("approved");
    // …and now they are an administrator: they can invite another one.
    await newPerson(82);
    expect(
      (
        await asUser<{ r: string }>(
          81,
          `select public.invite_person_access('${org}','${person(82)}','x82@example.invalid','admin','[]'::jsonb) r`,
        )
      ).rows[0].r,
    ).toBeTruthy();
  });

  it("an Administración invitation with an unverified email, or from someone no longer administrator, does not enter", async () => {
    await newPerson(83);
    const req = await invite(U.admin, 83, mail(83), "admin", "[]");
    await newUser(83, false);
    await send(U.admin, req, 83);
    expect(await claim(83)).toMatchObject({
      approved: false,
      reason: "unverified",
    });
    expect(await has(83, "special_roles")).toBe(false);

    await newPerson(84);
    const stale = await invite(U.admin, 84, mail(84), "admin", "[]");
    await newUser(84);
    await send(U.admin, stale, 84);
    // The administrator who created it loses the role before it is claimed.
    await w.db.exec(
      `update public.directory_access_requests set created_by='${id(U.programResp)}' where id='${stale}'`,
    );
    expect(await claim(84)).toMatchObject({
      approved: false,
      reason: "inviter_revoked",
    });
    expect(await status(stale)).toBe("pending");
    expect(await has(84, "special_roles")).toBe(false);
  });

  it("an invitation whose creator lost the right to give it does not enter", async () => {
    await newPerson(85, t.sound);
    const req = await invite(
      U.soundResp,
      85,
      mail(85),
      null,
      levels([t.sound, "collaborator"]),
    );
    await newUser(85);
    await send(U.soundResp, req, 85);
    await w.save(U.soundResp, null, []); // no longer Responsable
    expect(await claim(85)).toMatchObject({
      approved: false,
      reason: "inviter_revoked",
    });
    expect(await rolesOf(85)).toEqual([]);
    await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
    expect(await claim(85)).toMatchObject({ approved: true });
  });

  it("another email, an unverified one, an expired or a cancelled invitation do not enter", async () => {
    await newPerson(86, t.music);
    const req = await invite(
      U.musicResp,
      86,
      mail(86),
      null,
      levels([t.music, "collaborator"]),
    );
    await newUser(86);
    await send(U.musicResp, req, 86);
    await w.db.exec(
      `update auth.users set email='otro@example.invalid' where id='${user(86)}'`,
    );
    expect(await claim(86)).toMatchObject({ approved: false, reason: "none" });
    await w.db.exec(
      `update auth.users set email='${mail(86)}',email_confirmed_at=null where id='${user(86)}'`,
    );
    expect(await claim(86)).toMatchObject({
      approved: false,
      reason: "unverified",
    });
    await w.db.exec(
      `update auth.users set email_confirmed_at=now() where id='${user(86)}';
       update public.directory_access_requests set expires_at=now()-interval '1 minute' where id='${req}'`,
    );
    expect(await claim(86)).toMatchObject({
      approved: false,
      reason: "expired",
    });
    await w.db.exec(
      `update public.directory_access_requests set expires_at=now()+interval '5 days' where id='${req}'`,
    );
    await w.as(
      U.musicResp,
      `select public.cancel_directory_invitation('${org}','${req}')`,
    );
    expect(await claim(86)).toMatchObject({ approved: false, reason: "none" });
    expect(await rolesOf(86)).toEqual([]);
  });

  it("a legacy editor or planner request still waits for an administrator", async () => {
    await newPerson(87);
    await newUser(87);
    await w.db.exec(
      `insert into public.directory_access_requests(org_id,person_id,email,requested_role,status,user_id,created_by,invited_at,expires_at)
       values('${org}','${person(87)}','${mail(87)}','editor','pending','${user(87)}','${id(U.admin)}',now(),now()+interval '30 days')`,
    );
    expect(await claim(87)).toMatchObject({
      approved: false,
      reason: "needs_admin",
    });
  });
});

describe("an invitation to an account that already exists", () => {
  it("adds Pastor, offers the team, and never removes what the account already has", async () => {
    await newPerson(90, t.music);
    await newUser(90, true, "approved");
    await w.db.exec(
      `update public.profiles set approved_at=now() where user_id='${user(90)}'`,
    );
    await w.as(
      U.admin,
      `select public.save_member_access('${org}','${user(90)}',null,null,'${levels([t.sound, "collaborator"])}'::jsonb)`,
    );
    const req = await invite(
      U.admin,
      90,
      mail(90),
      "consulta",
      levels([t.music, "collaborator"]),
    );
    await send(U.admin, req, 90);
    expect(await claim(90)).toMatchObject({ approved: true });
    expect(await rolesOf(90)).toEqual(["sound:collaborator"]);
    expect((await offerRows(90)).map((o) => o.team)).toEqual(["music"]);
    expect(await has(90, "pastor_access")).toBe(true);
    expect(await status(req)).toBe("approved");
  });

  // Producción is retired: the special role that must survive the invitation is Admin.
  it("keeps the higher level, a special role and a faculty already given", async () => {
    await newPerson(91, t.music);
    await newUser(91, true, "approved");
    await w.db.exec(
      `update public.profiles set approved_at=now() where user_id='${user(91)}'`,
    );
    await w.as(
      U.admin,
      `select public.save_member_access('${org}','${user(91)}',null,'admin','${levels([t.music, "responsible"])}'::jsonb)`,
    );
    const req = await invite(
      U.admin,
      91,
      mail(91),
      null,
      levels([t.music, "collaborator"]),
    );
    await send(U.admin, req, 91);
    expect(await claim(91)).toMatchObject({ approved: true });
    expect(await rolesOf(91)).toEqual(["music:responsible"]);
    expect(await has(91, "special_roles")).toBe(true);
  });

  it("an existing administrator invited as Pastor stays administrator", async () => {
    await newPerson(92);
    await newUser(92, true, "approved");
    await w.db.exec(
      `update public.profiles set approved_at=now() where user_id='${user(92)}'`,
    );
    await w.as(
      U.admin,
      `select public.save_member_access('${org}','${user(92)}',null,'admin','[]'::jsonb)`,
    );
    const req = await invite(U.programResp, 92, mail(92), "consulta", "[]");
    await send(U.programResp, req, 92);
    expect(await claim(92)).toMatchObject({ approved: true });
    const r = await w.db.query<{ role: string }>(
      `select role from public.special_roles where user_id='${user(92)}'`,
    );
    expect(r.rows).toEqual([{ role: "admin" }]);
    expect(await has(92, "pastor_access")).toBe(true);
  });

  it("an account whose identity is linked to another person is not merged", async () => {
    await newPerson(93, t.music);
    await newPerson(94);
    await newUser(93, true, "approved");
    await w.db.exec(
      `update public.profiles set approved_at=now(),org_id='${org}',person_id='${person(94)}' where user_id='${user(93)}'`,
    );
    const req = await invite(
      U.musicResp,
      93,
      mail(93),
      null,
      levels([t.music, "collaborator"]),
    );
    await send(U.musicResp, req, 93);
    expect(await claim(93)).toMatchObject({
      approved: false,
      reason: "identity_conflict",
    });
    expect(await rolesOf(93)).toEqual([]);
    expect(await status(req)).toBe("pending");
  });
});

describe("the one-use link for Integrantes", () => {
  type Link = { id: string; token: string };
  beforeAll(async () => await newUser(110));
  const make = async (by: number, team: string) =>
    (
      await w.as<{ r: Link }>(
        by,
        `select public.create_member_link('${org}','${team}') r`,
      )
    ).rows[0].r;
  const redeem = async (n: number, token: string) =>
    (
      await asUser<{ r: { joined: boolean; reason?: string } }>(
        n,
        `select public.redeem_member_link('${token}') r`,
      )
    ).rows[0].r;
  const peek = async (n: number | null, token: string) =>
    (
      await asUser<{ r: { state: string; team?: string } }>(
        n,
        `select public.peek_member_link('${token}') r`,
      )
    ).rows[0].r;
  const linkState = async (linkId: string) =>
    (
      await w.db.query<{ s: string }>(
        `select case when redeemed_at is not null then 'accepted' when cancelled_at is not null then 'cancelled' when expires_at<now() then 'expired' else 'pending' end s from public.member_invite_links where id='${linkId}'`,
      )
    ).rows[0].s;

  it("Administración and the team's Responsable create it, Coordinación only where nobody else confirms; nobody else", async () => {
    await expect(make(U.programResp, t.music)).rejects.toThrow(
      /Team confirmation required/,
    );
    for (const by of [U.admin, U.musicResp])
      expect((await make(by, t.music)).token.length).toBeGreaterThanOrEqual(32);
    for (const by of [U.soundResp, U.musicCollab, U.programCollab, U.pastor])
      await expect(make(by, t.music)).rejects.toThrow();
    for (const by of [U.admin, U.programResp])
      expect((await make(by, t.program)).token.length).toBeGreaterThanOrEqual(
        32,
      );
    for (const by of [U.musicResp, U.programCollab, U.pastor])
      await expect(make(by, t.program)).rejects.toThrow();
    await expect(make(U.foreignAdmin, t.music)).rejects.toThrow();
    await expect(
      w.as(null, `select public.create_member_link('${org}','${t.music}')`),
    ).rejects.toThrow();
  });

  it("answers an existing and a missing team with the same error to someone who may not manage links", async () => {
    const missing = "00000000-0000-4000-8000-0000000000ff";
    const err = async (team: string) =>
      String(
        await make(U.soundResp, team).then(
          () => "no error",
          (e: unknown) => (e as Error).message,
        ),
      );
    const real = await err(t.music);
    expect(real).toMatch(/Forbidden/);
    expect(await err(missing)).toBe(real);
  });

  it("still tells Administración that a team does not exist", async () => {
    const missing = "00000000-0000-4000-8000-0000000000fe";
    await expect(make(U.admin, missing)).rejects.toThrow(/Invalid team/);
  });

  it("lasts 30 days and stores only a hash of the token", async () => {
    const l = await make(U.musicResp, t.music);
    const row = (
      await w.db.query<{ days: number; hash: string }>(
        `select round(extract(epoch from expires_at-created_at)/86400)::int days, token_hash hash from public.member_invite_links where id='${l.id}'`,
      )
    ).rows[0];
    expect(row.days).toBe(30);
    expect(row.hash).not.toContain(l.token);
    expect(row.hash).toMatch(/^[0-9a-f]{64}$/);
    const cols = await w.db.query(
      `select column_name from information_schema.columns where table_name='member_invite_links' and column_name='token'`,
    );
    expect(cols.rows).toEqual([]);
  });

  it("opening it consumes nothing, anonymous visitors cannot ask, and a signed-in one sees what it is for", async () => {
    const l = await make(U.musicResp, t.music);
    expect(await peek(110, l.token)).toMatchObject({
      state: "pending",
      team: "Música",
    });
    expect(await peek(110, l.token)).toMatchObject({ state: "pending" });
    expect(await linkState(l.id)).toBe("pending");
    await expect(peek(null, l.token)).rejects.toThrow();
    expect(await peek(110, "no-existe-0123456789")).toEqual({
      state: "invalid",
    });
    await newUser(100);
    expect(await peek(100, l.token)).toMatchObject({ state: "pending" });
    expect(await redeem(100, l.token)).toMatchObject({ joined: true });
  });

  it("redeeming leaves an offer for that team and nothing more, and uses the link up", async () => {
    const l = await make(U.musicResp, t.music);
    await newUser(101);
    expect(await redeem(101, l.token)).toMatchObject({ joined: true });
    expect(await rolesOf(101)).toEqual([]);
    const m = await w.db.query<{ status: string }>(
      `select status::text from public.memberships where user_id='${user(101)}'`,
    );
    expect(m.rows).toEqual([{ status: "approved" }]);
    const g = await w.db.query<{ permission: string }>(
      `select permission::text from public.permission_grants where subject_user_id='${user(101)}' order by 1`,
    );
    expect(g.rows.map((x) => x.permission)).toEqual(["read_agenda"]);
    expect(await has(101, "special_roles")).toBe(false);
    expect(await linkState(l.id)).toBe("accepted");
    expect(await offerRows(101)).toEqual([
      { team: "music", created_by: id(U.musicResp), status: "pending" },
    ]);
  });

  const peopleCount = async () =>
    Number(
      (
        await w.db.query<{ n: number }>(
          `select count(*)::int n from public.people where org_id='${org}'`,
        )
      ).rows[0].n,
    );
  const unnamed = (n: number) =>
    w.db.exec(
      `update public.profiles set first_name=null,last_name=null,display_name='Nueva cuenta' where user_id='${user(n)}'`,
    );
  const contact = (n: number, email: string) =>
    w.db.exec(
      `insert into public.person_contacts(org_id,person_id,email) values('${org}','${person(n)}','${email}')`,
    );
  const personOf = async (n: number) =>
    (
      await w.db.query<{ p: string | null }>(
        `select person_id::text p from public.profiles where user_id='${user(n)}'`,
      )
    ).rows[0].p;

  it("without a name it asks for one before redeeming: no «Nueva persona", async () => {
    const l = await make(U.musicResp, t.music);
    await newUser(170);
    await unnamed(170);
    const before = await peopleCount();
    expect(await redeem(170, l.token)).toEqual({
      joined: false,
      reason: "needs_name",
    });
    expect(await peopleCount()).toBe(before);
    expect(await personOf(170)).toBeNull();
    expect(await rolesOf(170)).toEqual([]);
    expect(await linkState(l.id)).toBe("pending");
    const named = await w.db.query(
      `select 1 from public.people where first_name='Nueva persona'`,
    );
    expect(named.rows).toEqual([]);
    // After completing the profile the same link works.
    await w.db.exec(
      `update public.profiles set first_name='Eva',last_name='Ficticia',display_name='Eva Ficticia' where user_id='${user(170)}'`,
    );
    expect(await redeem(170, l.token)).toMatchObject({ joined: true });
    expect(await personOf(170)).not.toBeNull();
  });

  it("links the directory person whose contact email is the account's verified email instead of duplicating it", async () => {
    const l = await make(U.musicResp, t.music);
    await newPerson(171);
    await contact(171, mail(172));
    await newUser(172);
    const before = await peopleCount();
    expect(await redeem(172, l.token)).toMatchObject({ joined: true });
    expect(await peopleCount()).toBe(before);
    expect(await personOf(172)).toBe(person(171));
    expect((await offerRows(172)).map((o) => o.team)).toEqual(["music"]);
  });

  it("an email shared by two people, or a person already linked to another account, is never guessed", async () => {
    const l = await make(U.musicResp, t.music);
    await newPerson(173);
    await newPerson(174);
    await contact(173, mail(175));
    await contact(174, mail(175));
    await newUser(175);
    const before = await peopleCount();
    expect(await redeem(175, l.token)).toMatchObject({ joined: true });
    expect(await peopleCount()).toBe(before + 1);
    expect([person(173), person(174)]).not.toContain(await personOf(175));
    const l2 = await make(U.musicResp, t.music);
    await newPerson(176);
    await contact(176, mail(177));
    await newUser(176);
    await w.db.exec(
      `update public.profiles set person_id='${person(176)}',org_id='${org}' where user_id='${user(176)}'`,
    );
    await newUser(177);
    expect(await redeem(177, l2.token)).toMatchObject({ joined: true });
    expect(await personOf(177)).not.toBe(person(176));
  });

  it("an inactive person, or an unverified account, is never linked by email", async () => {
    const l = await make(U.musicResp, t.music);
    await newPerson(178);
    await contact(178, mail(179));
    await w.db.exec(
      `update public.people set active=false where id='${person(178)}'`,
    );
    await newUser(179);
    expect(await redeem(179, l.token)).toMatchObject({ joined: true });
    expect(await personOf(179)).not.toBe(person(178));
    await newPerson(180);
    await contact(180, mail(181));
    await newUser(181, false);
    expect(await redeem(181, l.token)).toMatchObject({
      joined: false,
      reason: "unverified",
    });
    expect(await personOf(181)).toBeNull();
  });

  it("anon cannot redeem a team link", async () => {
    const l = await make(U.musicResp, t.music);
    await expect(
      w.as(null, `select public.redeem_member_link('${l.token}')`),
    ).rejects.toThrow();
  });

  it("a link for Programa leaves an Integrante de Programa offer and never Responsable or Administración", async () => {
    const l = await make(U.programResp, t.program);
    await newUser(160);
    expect(await redeem(160, l.token)).toMatchObject({
      joined: true,
      teamId: t.program,
    });
    expect(await rolesOf(160)).toEqual([]);
    expect((await offerRows(160)).map((o) => o.team)).toEqual(["program"]);
    expect(await has(160, "special_roles")).toBe(false);
    expect(await linkState(l.id)).toBe("accepted");
    await newUser(161);
    expect(await redeem(161, l.token)).toMatchObject({
      joined: false,
      reason: "used",
    });
  });

  it("a second account cannot use it, and two accounts at once leave exactly one winner", async () => {
    const l = await make(U.musicResp, t.music);
    await newUser(102);
    await newUser(103);
    const [a, b] = await Promise.all([
      redeem(102, l.token),
      redeem(103, l.token),
    ]);
    expect([a.joined, b.joined].filter(Boolean).length).toBe(1);
    const loser = a.joined ? b : a;
    expect(loser).toMatchObject({ joined: false, reason: "used" });
    expect((await offerRows(102)).length + (await offerRows(103)).length).toBe(
      1,
    );
    expect(await peek(110, l.token)).toEqual({ state: "accepted" });
  });

  it("an unverified email does not redeem and does not consume", async () => {
    const l = await make(U.musicResp, t.music);
    await newUser(104, false);
    expect(await redeem(104, l.token)).toMatchObject({
      joined: false,
      reason: "unverified",
    });
    expect(await rolesOf(104)).toEqual([]);
    expect(await linkState(l.id)).toBe("pending");
    await expect(
      w.as(null, `select public.redeem_member_link('${l.token}')`),
    ).rejects.toThrow();
  });

  it("an expired or cancelled link does not redeem", async () => {
    const old = await make(U.musicResp, t.music);
    await w.db.exec(
      `update public.member_invite_links set expires_at=now()-interval '1 minute' where id='${old.id}'`,
    );
    const gone = await make(U.musicResp, t.music);
    expect(
      (
        await w.as<{ r: boolean }>(
          U.musicResp,
          `select public.cancel_member_link('${org}','${gone.id}') r`,
        )
      ).rows[0].r,
    ).toBe(true);
    await newUser(105);
    expect(await redeem(105, old.token)).toMatchObject({
      joined: false,
      reason: "expired",
    });
    expect(await redeem(105, gone.token)).toMatchObject({
      joined: false,
      reason: "cancelled",
    });
    expect(await redeem(105, "inventado-0123456789abcdef")).toMatchObject({
      joined: false,
      reason: "invalid",
    });
    expect(await rolesOf(105)).toEqual([]);
    expect(await peek(110, old.token)).toEqual({ state: "expired" });
    expect(await peek(110, gone.token)).toEqual({ state: "cancelled" });
  });

  it("only who may invite cancels it", async () => {
    const l = await make(U.musicResp, t.music);
    for (const by of [U.soundResp, U.musicCollab, U.pastor])
      await expect(
        w.as(by, `select public.cancel_member_link('${org}','${l.id}')`),
      ).rejects.toThrow();
    expect(await linkState(l.id)).toBe("pending");
    expect(
      (
        await w.as<{ r: boolean }>(
          U.programResp,
          `select public.cancel_member_link('${org}','${l.id}') r`,
        )
      ).rows[0].r,
    ).toBe(true);
  });

  it("a link whose creator lost the right does not redeem", async () => {
    const l = await make(U.soundResp, t.sound);
    await w.save(U.soundResp, null, []);
    await newUser(106);
    expect(await redeem(106, l.token)).toMatchObject({
      joined: false,
      reason: "inviter_revoked",
    });
    await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
    expect(await linkState(l.id)).toBe("pending");
  });

  it("an account that already belongs to the team keeps the link unused; a suspended one is refused", async () => {
    const l = await make(U.musicResp, t.music);
    await newUser(107, true, "approved");
    await w.db.exec(
      `update public.profiles set approved_at=now() where user_id='${user(107)}'`,
    );
    await w.as(
      U.admin,
      `select public.save_member_access('${org}','${user(107)}',null,null,'${levels([t.music, "responsible"])}'::jsonb)`,
    );
    expect(await redeem(107, l.token)).toMatchObject({
      joined: false,
      reason: "already_member",
    });
    expect(await rolesOf(107)).toEqual(["music:responsible"]);
    expect(await linkState(l.id)).toBe("pending");
    await newUser(108, true, "suspended");
    expect(await redeem(108, l.token)).toMatchObject({
      joined: false,
      reason: "suspended",
    });
    expect(await linkState(l.id)).toBe("pending");
  });

  it("an existing account keeps everything it has when it joins another team", async () => {
    const l = await make(U.soundResp, t.sound);
    await newUser(109, true, "approved");
    await w.db.exec(
      `update public.profiles set approved_at=now() where user_id='${user(109)}'`,
    );
    await w.as(
      U.admin,
      `select public.save_member_access('${org}','${user(109)}',null,null,'${levels([t.music, "responsible"])}'::jsonb)`,
    );
    expect(await redeem(109, l.token)).toMatchObject({ joined: true });
    expect(await rolesOf(109)).toEqual(["music:responsible"]);
    expect((await offerRows(109)).map((o) => o.team)).toEqual(["sound"]);
  });

  it("the table is private: nobody reads it directly except who can manage the link", async () => {
    const l = await make(U.musicResp, t.music);
    const seen = async (by: number | null) =>
      (await w.as(by, "select id from public.member_invite_links")).rows.map(
        (r) => (r as { id: string }).id,
      );
    expect(await seen(U.musicResp)).toContain(l.id);
    expect(await seen(U.admin)).toContain(l.id);
    expect(await seen(U.soundResp)).not.toContain(l.id);
    expect(await seen(U.musicCollab)).toEqual([]);
    await expect(seen(null)).rejects.toThrow();
    await expect(
      w
        .as(
          U.musicResp,
          `update public.member_invite_links set expires_at=now()+interval '999 days' where id='${l.id}'`,
        )
        .then((r) => {
          if (r.affectedRows === 0) throw new Error("no rows");
          return r;
        }),
    ).rejects.toThrow();
  });
});

describe("looking up an existing account by email", () => {
  it("is only for the service role", async () => {
    await newUser(120);
    const lookup = (role: string) =>
      w.db.exec(`set role ${role}`).then(async () => {
        try {
          return (
            await w.db.query<{ r: string | null }>(
              `select public.auth_user_id_by_email('U120@example.invalid') r`,
            )
          ).rows[0].r;
        } finally {
          await w.db.exec("reset role");
        }
      });
    expect(await lookup("service_role")).toBe(user(120));
    await expect(lookup("authenticated")).rejects.toThrow();
    await expect(lookup("anon")).rejects.toThrow();
  });
});

describe("hardening after review", () => {
  const memberOf = async (n: number) =>
    (
      await w.db.query(
        `select 1 from public.memberships where user_id='${user(n)}'`,
      )
    ).rows.length > 0;
  it("a non-administrator cannot attach another account to an invitation, nor give it a membership", async () => {
    await newPerson(130, t.music);
    const req = await invite(
      U.musicResp,
      130,
      mail(130),
      null,
      levels([t.music, "collaborator"]),
    );
    const claimed = (
      await w.as<{ r: { attemptId: string } }>(
        U.musicResp,
        `select public.claim_directory_invitation('${org}','${req}') r`,
      )
    ).rows[0].r;
    await w.db.exec(
      `insert into auth.users(id,email,email_confirmed_at) values('${user(131)}','ajena@example.invalid',now())`,
    );
    for (const registered of ["false", "true"])
      await expect(
        w.as(
          U.musicResp,
          `select public.finish_directory_invitation('${org}','${req}','${claimed.attemptId}','${user(131)}',${registered})`,
        ),
      ).rejects.toThrow();
    expect(await memberOf(131)).toBe(false);
    // A wrong attempt creates no membership either.
    await newUser(130);
    expect(
      (
        await w.as<{ r: boolean }>(
          U.musicResp,
          `select public.finish_directory_invitation('${org}','${req}','${id(999)}','${user(130)}',true) r`,
        )
      ).rows[0].r,
    ).toBe(false);
    expect(await memberOf(130)).toBe(true); // created by newUser, not by the call
    await w.db.exec(
      `delete from public.memberships where user_id='${user(130)}'`,
    );
    expect(
      (
        await w.as<{ r: boolean }>(
          U.musicResp,
          `select public.finish_directory_invitation('${org}','${req}','${id(999)}','${user(130)}',true) r`,
        )
      ).rows[0].r,
    ).toBe(false);
    expect(await memberOf(130)).toBe(false);
  });

  it("resuming only works for the invited email when the caller is not an administrator", async () => {
    await newPerson(132, t.music);
    const req = await invite(
      U.musicResp,
      132,
      mail(132),
      null,
      levels([t.music, "collaborator"]),
    );
    await w.db.exec(
      `insert into auth.users(id,email,email_confirmed_at) values('${user(133)}','otra@example.invalid',now());
       update public.directory_access_requests set status='needs_review',user_id='${user(133)}' where id='${req}'`,
    );
    await expect(
      w.as(
        U.musicResp,
        `select public.resume_directory_membership('${org}','${req}')`,
      ),
    ).rejects.toThrow();
    expect(await memberOf(133)).toBe(false);
  });

  it("a link refused for identity leaves no membership behind", async () => {
    const l = (
      await w.as<{ r: { token: string } }>(
        U.musicResp,
        `select public.create_member_link('${org}','${t.music}') r`,
      )
    ).rows[0].r;
    await w.db.exec(
      `insert into auth.users(id,email,email_confirmed_at) values('${user(134)}','${mail(134)}',now())`,
    );
    await w.db.exec(
      `update public.profiles set org_id='${id(101)}' where user_id='${user(134)}'`,
    );
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${person(134)}','${id(101)}','Fo','Ra');
       update public.profiles set person_id='${person(134)}' where user_id='${user(134)}'`,
    );
    const r = (
      await asUser<{ r: { joined: boolean; reason?: string } }>(
        134,
        `select public.redeem_member_link('${l.token}') r`,
      )
    ).rows[0].r;
    expect(r).toMatchObject({ joined: false, reason: "identity_conflict" });
    expect(await memberOf(134)).toBe(false);
  });

  it("cancelling an unknown link answers like an unauthorized one", async () => {
    await expect(
      w.as(
        U.musicResp,
        `select public.cancel_member_link('${org}','${id(998)}')`,
      ),
    ).rejects.toThrow();
  });
});

// E16 T3: a team in an invitation is an offer; Administración and Pastor enter
// directly (owner decisions P2/P4). These tests replace on purpose the ones
// above that expected team access straight from the invitation.
describe("E16 · offers instead of team access", () => {
  const offers = async (n: number) =>
    (
      await w.db.query<{
        team_id: string;
        level: string;
        status: string;
        link_id: string | null;
      }>(
        `select team_id, level, status, link_id from public.invitation_team_offers where user_id='${user(n)}' order by level`,
      )
    ).rows;
  const flow = async (
    by: number,
    n: number,
    special: string | null,
    lv: string,
    ...teams: string[]
  ) => {
    await newPerson(n, ...teams);
    const req = await invite(by, n, mail(n), special, lv);
    await newUser(n);
    await send(by, req, n);
    return req;
  };

  it("an Integrante invitation leaves a pending offer and no permission", async () => {
    const req = await flow(
      U.musicResp,
      300,
      null,
      levels([t.music, "collaborator"]),
      t.music,
    );
    expect(await offers(300)).toMatchObject([
      { team_id: t.music, level: "collaborator", status: "pending" },
    ]);
    expect(await claim(300)).toMatchObject({ approved: true });
    expect(await status(req)).toBe("approved");
    expect(await rolesOf(300)).toEqual([]);
    expect(await offers(300)).toMatchObject([{ status: "pending" }]);
  });

  it("Administración by invitation still enters directly", async () => {
    await flow(U.admin, 301, "admin", "[]");
    expect(await claim(301)).toMatchObject({ approved: true });
    expect(await offers(301)).toEqual([]);
    expect(
      (
        await w.db.query(
          `select 1 from public.special_roles where user_id='${user(301)}' and role='admin'`,
        )
      ).rows.length,
    ).toBe(1);
  });

  it("Pastor enters directly, and the teams that come with it are offers", async () => {
    await flow(U.admin, 302, "consulta", "[]");
    expect(await claim(302)).toMatchObject({ approved: true });
    expect(await has(302, "pastor_access")).toBe(true);
    await flow(U.admin, 303, "consulta", levels([t.music, "collaborator"]));
    expect(await claim(303)).toMatchObject({ approved: true });
    expect(await has(303, "pastor_access")).toBe(true);
    expect(await rolesOf(303)).toEqual([]);
    expect(await offers(303)).toMatchObject([{ status: "pending" }]);
  });

  it("an account that already has access keeps it, and the new team is an offer", async () => {
    await newUser(304, true, "approved");
    await newPerson(304, t.music);
    await w.db.exec(
      `update public.profiles set person_id='${person(304)}', org_id='${org}' where user_id='${user(304)}'`,
    );
    await w.db.exec(
      `insert into public.area_roles(org_id,user_id,team_id,level,granted_by) values('${org}','${user(304)}','${t.music}','collaborator','${id(U.admin)}')`,
    );
    const req = await invite(
      U.admin,
      304,
      mail(304),
      null,
      levels([t.sound, "collaborator"]),
    );
    await w.db.exec(
      `update public.directory_access_requests set status='pending', user_id='${user(304)}', invited_at=now(), expires_at=now()+interval '30 days' where id='${req}'`,
    );
    await w.db.exec(`select private.create_offers_for_request('${req}')`);
    expect(await claim(304)).toMatchObject({ approved: true });
    expect(await rolesOf(304)).toEqual(["music:collaborator"]);
    expect(await offers(304)).toMatchObject([
      { team_id: t.sound, status: "pending" },
    ]);
  });

  it("redeeming the one-use link leaves an offer, not access", async () => {
    await newUser(305);
    const l = (
      await w.as<{ r: { id: string; token: string } }>(
        U.musicResp,
        `select public.create_member_link('${org}','${t.music}') r`,
      )
    ).rows[0].r;
    const r = (
      await asUser<{ r: { joined: boolean } }>(
        305,
        `select public.redeem_member_link('${l.token}') r`,
      )
    ).rows[0].r;
    expect(r.joined).toBe(true);
    expect(await rolesOf(305)).toEqual([]);
    expect(await offers(305)).toMatchObject([
      {
        team_id: t.music,
        level: "collaborator",
        status: "pending",
        link_id: l.id,
      },
    ]);
  });

  it("cancelling the invitation withdraws its pending offers", async () => {
    const req = await flow(
      U.musicResp,
      306,
      null,
      levels([t.music, "collaborator"]),
      t.music,
    );
    expect(await offers(306)).toMatchObject([{ status: "pending" }]);
    await w.as(
      U.musicResp,
      `select public.cancel_directory_invitation('${org}','${req}')`,
    );
    expect(await offers(306)).toMatchObject([{ status: "cancelled" }]);
  });
});

// E16 T10: the person who creates the one-use link may add a reference or
// nickname (at most 80 characters); only who may manage the link reads it.
describe("E16 · link reference", () => {
  const read = async (id: string, by: number) =>
    (
      await w.as<{ reference: string | null }>(
        by,
        `select reference from public.member_invite_links where id='${id}'`,
      )
    ).rows;
  it("stores the trimmed reference, blank means none, 81 characters fail, and the old two-argument call still works", async () => {
    const mk = async (ref: string | null) =>
      (
        await w.as<{ r: { id: string } }>(
          U.musicResp,
          `select public.create_member_link('${org}','${t.music}'${ref === null ? "" : `, ${ref === "" ? "''" : `'${ref}'`}`}) r`,
        )
      ).rows[0].r.id;
    const a = await mk("  Pablo del coro ");
    expect((await read(a, U.musicResp))[0].reference).toBe("Pablo del coro");
    expect((await read(await mk(""), U.musicResp))[0].reference).toBeNull();
    expect((await read(await mk(null), U.musicResp))[0].reference).toBeNull();
    await expect(mk("x".repeat(81))).rejects.toThrow();
    // Someone who does not manage music does not read it.
    expect(await read(a, U.soundResp)).toEqual([]);
  });
});

// Owner decision 29/12/2026: what Admin offered as Responsable is only Admin's.
describe("Admin's offer to be Responsable", () => {
  const offerOf = async (n: number) =>
    (
      await w.db.query<{ id: string }>(
        `select id from public.invitation_team_offers where user_id='${user(n)}' and status='pending'`,
      )
    ).rows[0].id;
  const answer = async (n: number) => {
    await asUser(
      n,
      `select public.respond_invitation_offer('${await offerOf(n)}',true)`,
    );
    return rolesOf(n);
  };
  const waiting = async (n: number) => {
    await newPerson(n);
    await newUser(n);
    const req = await invite(
      U.admin,
      n,
      mail(n),
      null,
      levels([t.sound, "responsible"]),
    );
    await send(U.admin, req, n);
    expect((await claim(n)).approved).toBe(true);
    return req;
  };

  it("the Coordinador neither takes it over by inviting again nor cancels it", async () => {
    const req = await waiting(960);
    for (const email of [mail(960), mail(961)])
      await expect(
        invite(U.programResp, 960, email, "consulta", "[]"),
      ).rejects.toThrow(/Invitation in progress/);
    await expect(
      w.as(
        U.programResp,
        `select public.cancel_directory_invitation('${org}','${req}')`,
      ),
    ).rejects.toThrow(/Forbidden/);
    expect(await answer(960)).toEqual(["sound:responsible"]);
    // Answered: the person can be invited again as before.
    expect(
      await invite(U.programResp, 960, mail(960), "consulta", "[]"),
    ).toBeTruthy();
  });

  it("Admin may still invite again", async () => {
    await waiting(962);
    expect(
      await invite(U.admin, 962, mail(962), "consulta", "[]"),
    ).toBeTruthy();
  });

  it("one the Coordinador had sent before names nobody", async () => {
    await waiting(963);
    await w.db.exec(
      `update public.invitation_team_offers set created_by='${id(U.programResp)}' where user_id='${user(963)}'`,
    );
    expect(await answer(963)).toEqual([]);
  });
});
