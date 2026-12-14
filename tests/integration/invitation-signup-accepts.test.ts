import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Owner decision 14/12/2026 (partial replacement of «aceptación por equipo
// siempre»): whoever creates the account from the invitation is in its teams
// without a second «Aceptar». An account that already existed is still asked.
let w: World;
let t: Record<string, string>;
const person = (n: number) => id(2100 + n);
const user = (n: number) => id(3100 + n);
const mail = (n: number) => `s${n}@example.invalid`;

async function seed(
  n: number,
  options: {
    invited?: boolean;
    status?: string;
    days?: number;
    email?: string;
    areas?: [string, string][];
    invitedAgo?: string;
  } = {},
) {
  const {
    invited = true,
    status = "pending",
    days = 30,
    email = mail(n),
    areas = [[t.music, "collaborator"]],
    invitedAgo = "0 minutes",
  } = options;
  await w.db.exec(
    `insert into auth.users(id,email,email_confirmed_at,invited_at) values('${user(n)}','${mail(n)}',now(),${invited ? `now()-interval '${invitedAgo}'` : "null"});
     insert into public.memberships(org_id,user_id,status) values('${org}','${user(n)}','pending');
     insert into public.people(id,org_id,first_name,last_name) values('${person(n)}','${org}','Persona','S${n}');
     insert into public.directory_access_requests(org_id,person_id,email,area_levels,created_by,status,user_id,invited_at,attempted_at,expires_at)
     values('${org}','${person(n)}','${email}','${JSON.stringify(areas.map(([team, level]) => ({ team, level })))}'::jsonb,'${id(U.admin)}','${status}','${user(n)}',now(),now(),now()+interval '${days} days')`,
  );
}
async function claim(n: number) {
  await w.db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${user(n)}',false)`,
  );
  try {
    return (
      await w.db.query<{ r: { approved: boolean; reason?: string } }>(
        "select public.claim_my_invitation() r",
      )
    ).rows[0].r;
  } finally {
    await w.db.exec(
      "reset role;select set_config('request.jwt.claim.sub','',false)",
    );
  }
}
const rows = async (sql: string) =>
  (await w.db.query<Record<string, string>>(sql)).rows;
const roles = (n: number) =>
  rows(
    `select team_id, level from public.area_roles where user_id='${user(n)}' order by level`,
  );
const offers = (n: number) =>
  rows(
    `select status from public.invitation_team_offers where user_id='${user(n)}' order by level, status`,
  );
const lists = (n: number) =>
  rows(
    `select team_id from public.team_memberships where person_id='${person(n)}'`,
  );

beforeAll(async () => {
  w = await World.create(0);
  t = w.teams;
  await w.db.exec("alter table auth.users add column invited_at timestamptz");
});
afterAll(async () => await w.db.close());

describe("claiming the invitation that created the account", () => {
  it("joins every team of the invitation, with nothing left to accept", async () => {
    await seed(1, {
      areas: [
        [t.music, "collaborator"],
        [t.sound, "responsible"],
      ],
    });
    expect(await claim(1)).toMatchObject({ approved: true });
    expect(await roles(1)).toEqual([
      { team_id: t.music, level: "collaborator" },
      { team_id: t.sound, level: "responsible" },
    ]);
    expect((await lists(1)).map((r) => r.team_id).sort()).toEqual(
      [t.music, t.sound].sort(),
    );
    expect(await offers(1)).toEqual([
      { status: "accepted" },
      { status: "accepted" },
    ]);
  });

  it("an account that already existed is still asked", async () => {
    await seed(2, { invited: false });
    expect(await claim(2)).toMatchObject({ approved: true });
    expect(await roles(2)).toEqual([]);
    expect(await offers(2)).toEqual([{ status: "pending" }]);
  });

  it("an account left over from an older invitation is still asked", async () => {
    await seed(7, { invitedAgo: "1 day" });
    expect(await claim(7)).toMatchObject({ approved: true });
    expect(await roles(7)).toEqual([]);
    expect(await offers(7)).toEqual([{ status: "pending" }]);
  });

  it("leaves any other pending offer of the account asking", async () => {
    await seed(3);
    await w.db.exec(
      `insert into public.invitation_team_offers(org_id,request_id,person_id,user_id,team_id,level,expires_at,created_by)
       select org_id,id,person_id,user_id,'${t.sound}','collaborator',expires_at,created_by
         from public.directory_access_requests where user_id='${user(3)}';
       insert into public.people(id,org_id,first_name,last_name) values('${person(30)}','${org}','Otra','Alta');
       insert into public.directory_access_requests(org_id,person_id,email,area_levels,created_by,status,user_id,invited_at,expires_at)
       values('${org}','${person(30)}','${mail(3)}','[]','${id(U.admin)}','cancelled','${user(3)}',now(),now()+interval '1 day');
       update public.invitation_team_offers set request_id=(select id from public.directory_access_requests where user_id='${user(3)}' and status='cancelled') where team_id='${t.sound}' and user_id='${user(3)}'`,
    );
    await claim(3);
    expect(await roles(3)).toEqual([
      { team_id: t.music, level: "collaborator" },
    ]);
    expect(await offers(3)).toEqual([
      { status: "accepted" },
      { status: "pending" },
    ]);
  });

  it("gives nothing when expired, cancelled or for another email", async () => {
    await seed(4, { days: -1 });
    await seed(5, { status: "cancelled" });
    await seed(6, { email: "otra@example.invalid" });
    expect((await claim(4)).reason).toBe("expired");
    expect((await claim(5)).reason).toBe("none");
    expect((await claim(6)).reason).toBe("none");
    for (const n of [4, 5, 6]) {
      expect(await roles(n)).toEqual([]);
      expect(await lists(n)).toEqual([]);
    }
  });
});
