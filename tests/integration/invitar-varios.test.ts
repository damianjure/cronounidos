import { isValidElement, type ReactNode } from "react";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { U, World, id, org } from "../helpers/access-world";
import { pgliteClient } from "./support/pglite-client";

// «Invitar a varios» (owner decision of 29/12/2026): the real screen, for each
// role, against every migration and its policies. What it offers must be exactly
// what the database lets that account do. Fictitious data.
const session = vi.hoisted(() => ({
  current: { state: "anonymous" } as Record<string, unknown>,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
  useRouter: () => ({}),
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => session.current,
  accessContext: async () => session.current,
}));

import InviteMany from "@/app/(interno)/personas/invitar/page";
import type { Invitee } from "@/lib/invite-many";

let w: World;
let music = "";
const P = {
  mail: id(701),
  noMail: id(702),
  invited: id(703),
  linked: id(704),
  twoTeams: id(705),
  account: id(706),
  elsewhere: id(707),
};

/** The people the screen shows to this user, read from what it renders. */
async function shown(user: number, equipo = music) {
  session.current = {
    state: "approved",
    orgId: org,
    user: { id: id(user) },
    client: pgliteClient(w.db, id(user)),
  };
  const page = await InviteMany({ searchParams: Promise.resolve({ equipo }) });
  const find = (node: ReactNode): Invitee[] | null => {
    if (Array.isArray(node))
      return node.map(find).find((found) => found !== null) ?? null;
    if (!isValidElement<{ people?: Invitee[]; children?: ReactNode }>(node))
      return null;
    return node.props.people ?? find(node.props.children);
  };
  return Object.fromEntries(
    (find(page) ?? []).map((p) => [p.id, { email: p.email, link: p.link }]),
  );
}

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  music = t.music!;
  const area = (team: string, level: string) => [{ team, level }];
  await w.save(U.programResp, null, area(t.program!, "responsible"));
  await w.save(U.musicResp, null, area(music, "responsible"));
  await w.save(U.musicCollab, null, area(music, "collaborator"));
  await w.save(U.soundResp, null, area(t.sound!, "responsible"));
  await w.db.exec(
    Object.entries(P)
      .map(
        ([name, p]) =>
          `insert into public.people(id,org_id,first_name,last_name) values('${p}','${org}','${name}','Ficticia');
           insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${name === "elsewhere" ? t.sound : music}','${p}');`,
      )
      .join("") +
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${t.sound}','${P.twoTeams}');
       insert into public.person_contacts(org_id,person_id,email) values('${org}','${P.mail}','mail@example.invalid'),('${org}','${P.elsewhere}','elsewhere@example.invalid');
       insert into public.directory_access_requests(org_id,person_id,email,area_levels,status,created_by,invited_at,expires_at)
         values('${org}','${P.invited}','invited@example.invalid','[{"team":"${music}","level":"collaborator"}]','pending','${id(U.admin)}',now(),now()+interval '30 days');
       update public.profiles set org_id='${org}',person_id='${P.account}' where user_id='${id(U.other)}';`,
  );
  await w.as(
    U.admin,
    `select public.create_person_link('${org}','${P.linked}','${music}','link')`,
  );
});
afterAll(async () => await w.db.close());

it("Admin: whoever has no account, invitation or live link", async () => {
  expect(await shown(U.admin)).toEqual({
    [P.mail]: { email: "mail@example.invalid", link: true },
    [P.noMail]: { email: null, link: true },
    [P.twoTeams]: { email: null, link: true },
  });
});

it("Responsable: the same team, and no link for someone shared with another", async () => {
  expect(await shown(U.musicResp)).toEqual({
    [P.mail]: { email: "mail@example.invalid", link: true },
    [P.noMail]: { email: null, link: true },
    [P.twoTeams]: { email: null, link: false },
  });
});

it("whoever cannot invite to that team does not get the screen", async () => {
  // Coordinación asks the Responsable for each person, as today.
  for (const user of [U.programResp, U.musicCollab, U.soundResp, U.plain])
    await expect(shown(user)).rejects.toThrow("not found");
  await expect(shown(U.musicResp, w.foreignTeam)).rejects.toThrow("not found");
});

it("Coordinación is not invited in one go, not even by Admin", async () => {
  await expect(shown(U.admin, w.teams.program!)).rejects.toThrow("not found");
});

it("the Coordinador, only in a team Coordinación runs and nobody leads", async () => {
  const team = id(790);
  const run = (managed: boolean) =>
    w.db.exec(
      `update public.teams set program_managed=${managed} where id='${team}'`,
    );
  await w.db.exec(
    `insert into public.teams(id,org_id,name) values('${team}','${org}','Bienvenida');
     insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${P.noMail}');`,
  );
  await run(false);
  await expect(shown(U.programResp, team)).rejects.toThrow("not found");
  await run(true);
  expect(Object.keys(await shown(U.programResp, team))).toEqual([P.noMail]);
  await w.db.exec(
    `delete from public.team_memberships where team_id='${team}'; delete from public.teams where id='${team}'`,
  );
});

it("everything it offers a Responsable is accepted, and then leaves the list", async () => {
  await w.as(
    U.musicResp,
    `select public.invite_person_access('${org}','${P.mail}','mail@example.invalid',null,'[{"team":"${music}","level":"collaborator"}]'::jsonb)`,
  );
  await w.as(
    U.musicResp,
    `select public.create_person_link('${org}','${P.noMail}','${music}','link')`,
  );
  // An invitation whose email did not go out is not «invited»: it can be retried.
  expect(Object.keys(await shown(U.musicResp)).sort()).toEqual(
    [P.mail, P.twoTeams].sort(),
  );
  await w.db.exec(
    `update public.directory_access_requests set status='pending' where person_id='${P.mail}'`,
  );
  expect(Object.keys(await shown(U.musicResp))).toEqual([P.twoTeams]);
});
