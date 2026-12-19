import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// S3 of «Asignar por rol»: a team that has a Responsable picks its own people.
// Coordinación (a global `assign`) no longer assigns there; Admin keeps the
// exception; teams without a Responsable and the team's own people are
// unchanged. Fictitious data only.
describe("assign by role: teams with a Responsable pick their own people", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const meeting = id(700);
  const musicRole = id(2000),
    mediaRole = id(2001);
  let n = 0;
  const call = (pos: string, person: string) =>
    `select public.staff_meeting_position('${pos}',(select version from public.meetings where id='${meeting}'),'${person}',null,null,null)`;
  // A vacant position of `team` in the published meeting.
  async function vacant(team: string) {
    const pos = id(2100 + n++);
    await x.w.db.exec(
      `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${pos}','${org}','${meeting}','${team}','${team === x.teams.music ? musicRole : mediaRole}','required',${n})`,
    );
    return pos;
  }
  // A position of `team` held by `person`, with a pending swap proposed by them.
  async function swap(
    team: string,
    person: string,
    user: number,
    proposed: string,
  ) {
    const pos = id(2100 + n++),
      asg = id(2100 + n++);
    await x.w.db.exec(`
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${pos}','${org}','${meeting}','${team}','${team === x.teams.music ? musicRole : mediaRole}','required',${n});
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id) values('${asg}','${org}','${meeting}','${pos}','${person}','${team}','${team === x.teams.music ? musicRole : mediaRole}')`);
    const r = await x.w.as<{ id: string }>(
      user,
      `select public.request_swap('${asg}','${proposed}',null) as id`,
    );
    return r.rows[0].id;
  }
  // Calls a function that reads auth.uid() as `user`, without switching role.
  async function asUser<T>(user: number, sql: string) {
    await x.w.db.exec(
      `select set_config('request.jwt.claim.sub','${id(user)}',false)`,
    );
    try {
      return (await x.w.db.query<T>(sql)).rows;
    } finally {
      await x.w.db.exec(`select set_config('request.jwt.claim.sub','',false)`);
    }
  }

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`
      insert into public.roles(id,org_id,team_id,name) values
        ('${musicRole}','${org}','${x.teams.music}','Teclado'),('${mediaRole}','${org}','${x.teams.multimedia}','Proyección');
      insert into public.team_memberships(org_id,team_id,person_id) values
        ('${org}','${x.teams.multimedia}','${P.plain}'),('${org}','${x.teams.multimedia}','${P.soundCollab}');`);
  });
  afterAll(async () => await x.w.db.close());

  describe("staff_meeting_position", () => {
    it("refuses Coordinación on a team with a Responsable", async () => {
      expect(await x.w.can(U.programResp, "assign")).toBe(true);
      const pos = await vacant(x.teams.music);
      expect(await x.outcome(U.programResp, call(pos, P.noAccount))).toMatch(
        /Forbidden/,
      );
    });

    it("still lets Coordinación assign in a team without a Responsable", async () => {
      const pos = await vacant(x.teams.multimedia);
      expect(await x.outcome(U.programResp, call(pos, P.plain))).toBe(
        "ALLOWED",
      );
    });

    it("still lets Admin assign as the exception", async () => {
      const pos = await vacant(x.teams.music);
      expect(await x.outcome(U.admin, call(pos, P.noAccount))).toBe("ALLOWED");
    });

    it("still lets the team's own Responsable assign", async () => {
      const pos = await vacant(x.teams.music);
      expect(await x.outcome(U.musicResp, call(pos, P.noAccount))).toBe(
        "ALLOWED",
      );
    });

    it("still lets someone of the team with assign keep assigning", async () => {
      // A Colabora of Música who also holds `assign` for Música only.
      await x.w.db.exec(
        `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.musicCollab)}','assign','${x.teams.music}'),('${org}','${id(U.musicCollab)}','read_people','${x.teams.music}') on conflict do nothing`,
      );
      const pos = await vacant(x.teams.music);
      expect(await x.outcome(U.musicCollab, call(pos, P.noAccount))).toBe(
        "ALLOWED",
      );
    });

    it("does not count a Responsable without an approved account as «has a Responsable»", async () => {
      // Sound's Responsable is not an approved member any more.
      await x.w.db.exec(
        `update public.memberships set status='pending' where org_id='${org}' and user_id='${id(U.soundResp)}'`,
      );
      try {
        const pos = id(2095);
        await x.w.db.exec(`
          insert into public.roles(id,org_id,team_id,name) values('${id(2003)}','${org}','${x.teams.sound}','Mesa');
          insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${pos}','${org}','${meeting}','${x.teams.sound}','${id(2003)}','required',98)`);
        expect(await x.outcome(U.programResp, call(pos, P.soundCollab))).toBe(
          "ALLOWED",
        );
      } finally {
        await x.w.db.exec(
          `update public.memberships set status='approved' where org_id='${org}' and user_id='${id(U.soundResp)}'`,
        );
      }
    });

    it("still lets Programa's own Responsable assign in Programa", async () => {
      await x.w.db.exec(
        `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${x.teams.program}','${P.plain}') on conflict do nothing`,
      );
      const pos = id(2090),
        programRole = id(2002);
      await x.w.db.exec(`
        insert into public.roles(id,org_id,team_id,name) values('${programRole}','${org}','${x.teams.program}','Coordina');
        insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${pos}','${org}','${meeting}','${x.teams.program}','${programRole}','required',99)`);
      expect(await x.outcome(U.programResp, call(pos, P.plain))).toBe(
        "ALLOWED",
      );
    });
  });

  describe("assignments row policies", () => {
    // Direct writes are revoked from `authenticated`; the policies are the
    // second wall. Grant the privilege for the test so the policy decides.
    beforeAll(() =>
      x.w.db.exec("grant insert on public.assignments to authenticated"),
    );
    afterAll(() =>
      x.w.db.exec("revoke insert on public.assignments from authenticated"),
    );
    const insert = (
      pos: string,
      team: string,
      person: string,
      role: string,
      row: number,
    ) =>
      `insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id) values('${id(row)}','${org}','${meeting}','${pos}','${person}','${team}','${role}')`;

    it("refuses Coordinación on a team with a Responsable and lets the Responsable", async () => {
      const pos = await vacant(x.teams.music);
      expect(
        await x.outcome(
          U.programResp,
          insert(pos, x.teams.music, P.noAccount, musicRole, 2300),
        ),
      ).toMatch(/row-level security/);
      expect(
        await x.outcome(
          U.musicResp,
          insert(pos, x.teams.music, P.noAccount, musicRole, 2301),
        ),
      ).toBe("ALLOWED");
    });

    it("lets Coordinación insert where the team has no Responsable", async () => {
      const pos = await vacant(x.teams.multimedia);
      expect(
        await x.outcome(
          U.programResp,
          insert(pos, x.teams.multimedia, P.plain, mediaRole, 2302),
        ),
      ).toBe("ALLOWED");
    });
  });

  describe("get_meeting_staffing", () => {
    const flags = async (user: number) =>
      Object.fromEntries(
        (
          await x.w.as<{ v: { teams: { id: string; canAssign: boolean }[] } }>(
            user,
            `select public.get_meeting_staffing('${meeting}') v`,
          )
        ).rows[0].v.teams.map((t) => [t.id, t.canAssign]),
      );

    it("flags per team whether the caller may assign", async () => {
      const prog = await flags(U.programResp);
      expect(prog[x.teams.music]).toBe(false);
      expect(prog[x.teams.multimedia]).toBe(true);
      expect((await flags(U.admin))[x.teams.music]).toBe(true);
      expect((await flags(U.musicResp))[x.teams.music]).toBe(true);
    });
  });

  describe("swaps", () => {
    it("decide_swap: Coordinación is refused on a team with a Responsable, the Responsable is not", async () => {
      const req = await swap(
        x.teams.music,
        P.musicCollab,
        U.musicCollab,
        P.noAccount,
      );
      expect(
        await x.outcome(
          U.programResp,
          `select public.decide_swap('${req}',true)`,
        ),
      ).toMatch(/Forbidden/);
      expect(
        await x.outcome(
          U.musicResp,
          `select public.decide_swap('${req}',true)`,
        ),
      ).toBe("ALLOWED");
    });

    it("decide_swap: Coordinación still decides where the team has no Responsable", async () => {
      const req = await swap(
        x.teams.multimedia,
        P.plain,
        U.plain,
        P.soundCollab,
      );
      expect(
        await x.outcome(
          U.programResp,
          `select public.decide_swap('${req}',true)`,
        ),
      ).toBe("ALLOWED");
    });

    it("request_swap only notifies who can decide", async () => {
      const kinds = async (user: number) =>
        (await x.notices(user, "planner_swap_request")).length;
      const before = {
        prog: await kinds(U.programResp),
        music: await kinds(U.musicResp),
      };
      await swap(x.teams.music, P.musicCollab, U.musicCollab, P.musicResp);
      expect(await kinds(U.programResp)).toBe(before.prog);
      expect(await kinds(U.musicResp)).toBeGreaterThan(before.music);
    });
  });

  describe("can_staff_team (live replacements) stays open to Coordinación", () => {
    const ok = async (user: number, team: string) =>
      (
        await asUser<{ ok: boolean }>(
          user,
          `select private.can_staff_team('${org}','${team}') ok`,
        )
      )[0].ok;
    it("is not narrowed by the team rule (owner decision 19/12/2026)", async () => {
      expect(await ok(U.programResp, x.teams.music)).toBe(true);
      expect(await ok(U.programResp, x.teams.multimedia)).toBe(true);
      expect(await ok(U.admin, x.teams.music)).toBe(true);
      expect(await ok(U.musicResp, x.teams.music)).toBe(true);
    });
  });
});
