import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Alta con aprobación (alternativa A): Coordinación asks for a NEW person in a
// team that has a Responsable; the person only exists once he (or Administración)
// accepts. Nothing is created while the request is pending, rejected or expired.
let w: World;
let t: Record<string, string>;
const rid = (n: number) => id(7000 + n);
const q = (s: string | null) =>
  s === null ? "null" : `'${s.replace(/'/g, "''")}'`;
const request = (
  by: number | null,
  team: string,
  first: string,
  last: string,
  n: number,
  note: string | null = null,
) =>
  w.as<{ r: string }>(
    by,
    `select public.request_team_person('${org}','${team}',${q(first)},${q(last)},${q(note)},'${rid(n)}') r`,
  );
const resolve = (
  by: number | null,
  req: string,
  accept: boolean,
  note: string | null = null,
  allow = false,
) =>
  w.as(
    by,
    `select public.resolve_team_person_request('${req}',${accept},${q(note)},${allow})`,
  );
const count = async (sql: string) =>
  (await w.db.query<{ n: number }>(`select count(*)::int n from ${sql}`))
    .rows[0].n;
const denied = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch {
    return true;
  }
  return false;
};
const status = async (req: string) =>
  (
    await w.db.query<{ s: string }>(
      `select status s from public.team_person_requests where id='${req}'`,
    )
  ).rows[0]?.s;
const people = (first: string) =>
  count(`public.people where first_name='${first}'`);
const notices = (kind: string, user: number) =>
  count(
    `public.assignment_notifications where kind='${kind}' and user_id='${id(user)}'`,
  );
const list = async (by: number, team: string | null = null) =>
  (
    await w.as<{ id: string }>(
      by,
      `select * from public.list_team_person_requests('${org}',${team ? `'${team}'` : "null"})`,
    )
  ).rows;

beforeAll(async () => {
  w = await World.create();
  t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.db.exec(
    `insert into public.teams(id,org_id,name,program_managed) values('${id(600)}','${org}','Libre',true)`,
  );
});
afterAll(async () => await w.db.close());

describe("asking", () => {
  it("Coordinación asks for a team with a Responsable: a pending request, no person, a notice to the Responsable", async () => {
    const before = await count("public.people");
    const r = (
      await request(U.programResp, t.music, "Lucía", "Prueba", 1, "De Sur")
    ).rows[0].r;
    expect(await status(r)).toBe("pending");
    expect(await count("public.people")).toBe(before);
    expect(await notices("team_person_requested", U.musicResp)).toBe(1);
  });
  it("the same request id is idempotent; the same name in the same team is refused", async () => {
    const a = (await request(U.programResp, t.music, "Lucía", "Prueba", 1))
      .rows[0].r;
    expect(
      await count("public.team_person_requests where first_name='Lucía'"),
    ).toBe(1);
    expect(a).toBe(rid(1));
    expect(
      await denied(request(U.programResp, t.music, " lucia ", "PRUEBA", 2)),
    ).toBe(true);
  });
  it("refuses a team without a Responsable (there Coordinación creates directly), an Integrante, Pastor, outsiders and anon", async () => {
    const cases: [number | null, string][] = [
      [U.programResp, id(600)], // program_managed, no Responsable
      [U.musicCollab, t.music],
      [U.musicResp, t.sound], // a Responsable asking for another team
      [U.pastor, t.music],
      [U.plain, t.music],
      [U.foreignAdmin, t.music],
      [null, t.music],
    ];
    for (const [by, team] of cases)
      expect(
        await denied(request(by, team, "Nadie", "Nunca", 90 + (by ?? 0))),
      ).toBe(true);
    expect(await people("Nadie")).toBe(0);
    expect(
      await count("public.team_person_requests where first_name='Nadie'"),
    ).toBe(0);
  });
  it("Administración may ask too; the notice goes to the Responsable", async () => {
    const r = (await request(U.admin, t.sound, "Omar", "Admin", 3)).rows[0].r;
    expect(await status(r)).toBe("pending");
    expect(await notices("team_person_requested", U.soundResp)).toBe(1);
  });
});

describe("who sees the request", () => {
  it("the requester, the Responsable of that team and Administración; nobody else", async () => {
    expect((await list(U.programResp)).length).toBe(1);
    const music = await list(U.musicResp);
    expect(music.length).toBe(1);
    expect((await list(U.admin)).length).toBe(2);
    expect((await list(U.soundResp)).length).toBe(1);
    expect((await list(U.musicCollab)).length).toBe(0);
    expect((await list(U.pastor)).length).toBe(0);
    expect((await list(U.plain)).length).toBe(0);
    const direct = await w.as<{ n: number }>(
      U.musicCollab,
      `select count(*)::int n from public.team_person_requests`,
    );
    expect(direct.rows[0].n).toBe(0);
  });
  it("no direct write on the table", async () => {
    for (const by of [U.programResp, U.musicResp, U.admin])
      expect(
        await denied(
          w.as(by, `update public.team_person_requests set status='accepted'`),
        ),
      ).toBe(true);
    expect(
      await denied(
        w.as(
          U.admin,
          `insert into public.team_person_requests(org_id,team_id,requested_by,first_name,last_name) values('${org}','${t.music}','${id(U.admin)}','X','Y')`,
        ),
      ),
    ).toBe(true);
  });
});

describe("deciding", () => {
  it("the requester cannot decide his own request; another team's Responsable cannot; an Integrante cannot", async () => {
    const r = rid(1);
    for (const by of [
      U.programResp,
      U.soundResp,
      U.musicCollab,
      U.pastor,
      null,
    ])
      expect(await denied(resolve(by, r, true))).toBe(true);
    expect(await status(r)).toBe("pending");
    expect(await people("Lucía")).toBe(0);
  });
  it("rejecting creates nothing, keeps the reason and tells Coordinación", async () => {
    await resolve(U.musicResp, rid(1), false, "Sin lugar");
    expect(await status(rid(1))).toBe("rejected");
    expect(await people("Lucía")).toBe(0);
    expect(await notices("team_person_rejected", U.programResp)).toBe(1);
    expect(await denied(resolve(U.musicResp, rid(1), true))).toBe(true);
  });
  it("after a rejection Coordinación can ask again", async () => {
    const r = (await request(U.programResp, t.music, "Lucía", "Prueba", 4))
      .rows[0].r;
    expect(await status(r)).toBe("pending");
  });
  it("accepting by the Responsable creates the person (active, no access, no contacts) in that team", async () => {
    await resolve(U.musicResp, rid(4), true);
    expect(await status(rid(4))).toBe("accepted");
    expect(await people("Lucía")).toBe(1);
    expect(
      await count(
        `public.team_memberships tm join public.people p on p.id=tm.person_id where p.first_name='Lucía' and tm.team_id='${t.music}'`,
      ),
    ).toBe(1);
    expect(
      await count(
        "public.person_contacts pc join public.people p on p.id=pc.person_id where p.first_name='Lucía'",
      ),
    ).toBe(0);
    expect(
      await count("public.people where first_name='Lucía' and active"),
    ).toBe(1);
    expect(await notices("team_person_accepted", U.programResp)).toBe(1);
  });
  it("Administración can accept any request but never his own", async () => {
    expect(await denied(resolve(U.admin, rid(3), true))).toBe(true);
    await resolve(U.soundResp, rid(3), true);
    expect(await people("Omar")).toBe(1);
    const r = (await request(U.programResp, t.music, "Hugo", "Admin", 10))
      .rows[0].r;
    await resolve(U.admin, r, true);
    expect(await status(r)).toBe("accepted");
    expect(await people("Hugo")).toBe(1);
  });
  it("an existing person with that name asks for confirmation; «es otra persona» creates it", async () => {
    const r = (await request(U.programResp, t.music, "Omar", "Admin", 5))
      .rows[0].r;
    expect(await denied(resolve(U.musicResp, r, true))).toBe(true);
    expect(await status(r)).toBe("pending");
    await resolve(U.musicResp, r, true, null, true);
    expect(await people("Omar")).toBe(2);
  });
  it("one team's Responsable cannot decide a request of a team he does not lead", async () => {
    const r = (await request(U.programResp, t.sound, "Sara", "Sonido", 6))
      .rows[0].r;
    expect(await denied(resolve(U.musicResp, r, true))).toBe(true);
    await resolve(U.soundResp, r, true);
    expect(await people("Sara")).toBe(1);
  });
});

describe("withdrawing, voiding and expiring", () => {
  it("only the requester withdraws a pending request", async () => {
    const r = (await request(U.programResp, t.music, "Rita", "Retiro", 7))
      .rows[0].r;
    expect(
      await denied(
        w.as(U.musicResp, `select public.cancel_team_person_request('${r}')`),
      ),
    ).toBe(true);
    await w.as(
      U.programResp,
      `select public.cancel_team_person_request('${r}')`,
    );
    expect(await status(r)).toBe("cancelled");
    expect(await denied(resolve(U.musicResp, r, true))).toBe(true);
    expect(await people("Rita")).toBe(0);
  });
  it("a request older than 14 days is expired when listed or resolved, creates nothing and tells Coordinación and Administración", async () => {
    const r = (await request(U.programResp, t.music, "Eva", "Vence", 8)).rows[0]
      .r;
    await w.db.exec(
      `update public.team_person_requests set expires_at = now() - interval '1 day' where id='${r}'`,
    );
    const out = await resolve(U.musicResp, r, true);
    expect(out.rows[0]).toEqual({ resolve_team_person_request: "expired" });
    expect(await status(r)).toBe("expired");
    expect(await people("Eva")).toBe(0);
    expect(await notices("team_person_expired", U.programResp)).toBe(1);
    expect(await notices("team_person_expired", U.admin)).toBe(1);
  });
  it("a team that loses its Responsable voids its pending requests where Coordinación may now add directly", async () => {
    await w.db.exec(
      `update public.teams set program_managed=true where id='${t.sound}'`,
    );
    const r = (await request(U.programResp, t.sound, "Vera", "Vacante", 9))
      .rows[0].r;
    await w.as(
      U.admin,
      `select public.set_team_responsible('${t.sound}','${id(U.soundResp)}',false)`,
    );
    await list(U.programResp);
    expect(await status(r)).toBe("cancelled");
    expect(await notices("team_person_void", U.programResp)).toBe(1);
    expect(await people("Vera")).toBe(0);
  });
});

describe("other organizations, anon and internals", () => {
  it("anon and another organization read nothing and cannot call the functions", async () => {
    for (const by of [null, U.foreignAdmin]) {
      const direct = await denied(
        w.as(by, `select count(*) from public.team_person_requests`),
      );
      if (!direct)
        expect(
          (
            await w.as<{ n: number }>(
              by,
              `select count(*)::int n from public.team_person_requests`,
            )
          ).rows[0].n,
        ).toBe(0);
      expect(await denied(resolve(by, rid(3), true))).toBe(true);
      expect(
        await denied(
          w.as(by, `select public.cancel_team_person_request('${rid(3)}')`),
        ),
      ).toBe(true);
    }
  });
  it("the settle function is not callable by clients", async () => {
    expect(
      await denied(
        w.as(U.admin, `select private.settle_team_person_requests('${org}')`),
      ),
    ).toBe(true);
  });
  it("someone else's request id is refused, not reused", async () => {
    expect(
      await denied(
        w.as(
          U.admin,
          `select public.request_team_person('${org}','${t.music}','Otro','Nombre',null,'${rid(10)}')`,
        ),
      ),
    ).toBe(true);
  });
});

describe("after the requester loses access, and on a team Coordinación does not run", () => {
  it("a suspended requester no longer reads or withdraws his requests", async () => {
    const r = (await request(U.programResp, t.music, "Sol", "Suspendida", 20))
      .rows[0].r;
    await w.db.exec(
      `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.programResp)}'`,
    );
    const direct = await w.as<{ n: number }>(
      U.programResp,
      `select count(*)::int n from public.team_person_requests`,
    );
    expect(direct.rows[0].n).toBe(0);
    expect(
      await denied(
        w.as(U.programResp, `select public.cancel_team_person_request('${r}')`),
      ),
    ).toBe(true);
    expect(await status(r)).toBe("pending");
    await w.db.exec(
      `update public.memberships set status='approved' where org_id='${org}' and user_id='${id(U.programResp)}'`,
    );
  });
  it("on a team Coordinación does not run the request stays and Admin is told once", async () => {
    await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
    await w.db.exec(
      `update public.teams set program_managed=false where id='${t.sound}'`,
    );
    const before = await notices("team_person_requested", U.admin);
    const r = (await request(U.programResp, t.sound, "Nora", "Ajena", 21))
      .rows[0].r;
    expect(await notices("team_person_requested", U.admin)).toBe(before);
    await w.as(
      U.admin,
      `select public.set_team_responsible('${t.sound}','${id(U.soundResp)}',false)`,
    );
    await list(U.programResp);
    await list(U.programResp);
    expect(await status(r)).toBe("pending");
    expect(await notices("team_person_requested", U.admin)).toBe(before + 1);
    await resolve(U.admin, r, true);
    expect(await people("Nora")).toBe(1);
  });
});

describe("regression", () => {
  it("create_team_person by the Responsable still works", async () => {
    const v = await w.as<{ r: string }>(
      U.musicResp,
      `select public.create_team_person('${org}','${t.music}','Directo','Sin Pedido',null,false) r`,
    );
    expect(v.rows[0].r).toMatch(/^[0-9a-f-]{36}$/);
  });
});
