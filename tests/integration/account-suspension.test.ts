import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 E17 T7 (S7): una cuenta suspendida conserva sus asignaciones futuras para
// revisión, pero no cuentan como confirmadas mientras dure la suspensión; se avisa
// a los Responsables y a Programa (y a Administración si conducía un equipo); al
// reactivar no se devuelve un puesto que otra persona ya cubrió; todo con autor y fecha.
let w: World;
const ids = {
  person: id(700),
  other: id(701),
  role: id(710),
  future: id(720),
  past: id(721),
  p1: id(730),
  p2: id(731),
  p3: id(732),
  pPast: id(733),
  a1: id(740),
  a2: id(741),
  a3: id(742),
  aPast: id(743),
  cover: id(744),
};
const status = (user: number, to: "suspended" | "approved") =>
  to === "suspended"
    ? w.as(
        U.admin,
        `select public.set_member_status('${org}','${id(user)}','suspended')`,
      )
    : w.as(
        U.admin,
        `select public.approve_member('${org}','${id(user)}','member')`,
      );
const asg = async (a: string) =>
  (
    await w.db.query<{
      status: string;
      replaced_by_id: string | null;
      review_reason: string | null;
    }>(
      `select status,replaced_by_id,review_reason from public.assignments where id='${a}'`,
    )
  ).rows[0];
const notices = async (user: number, kind: string) =>
  (
    await w.db.query<{ payload_json: Record<string, unknown> }>(
      `select payload_json from public.assignment_notifications where user_id='${id(user)}' and kind='${kind}'`,
    )
  ).rows;
const staffing = async (meeting: string) =>
  (
    await w.as<{
      s: {
        teams: {
          positions: { id: string; assignment: { status: string } | null }[];
        }[];
      };
    }>(U.admin, `select public.get_meeting_staffing('${meeting}') as s`)
  ).rows[0].s;

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
  await w.db.exec(`
    insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.other)}','administer',null);
    insert into public.people(id,org_id,first_name,last_name) values
      ('${ids.person}','${org}','Ana','Ficticia'),('${ids.other}','${org}','Beto','Ficticio');
    update public.profiles set person_id='${ids.person}', org_id='${org}' where user_id='${id(U.musicCollab)}';
    insert into public.roles(id,org_id,team_id,name) values('${ids.role}','${org}',null,'Apoyo');
    insert into public.meetings(id,org_id,title,date,start_local_time) values
      ('${ids.future}','${org}','Futura',current_date+5,'10:00'),
      ('${ids.past}','${org}','Pasada',current_date-5,'10:00');
    insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
      ('${ids.p1}','${org}','${ids.future}','${t.music}','${ids.role}','critical',1),
      ('${ids.p2}','${org}','${ids.future}','${t.music}','${ids.role}','required',2),
      ('${ids.p3}','${org}','${ids.future}','${t.music}','${ids.role}','required',3),
      ('${ids.pPast}','${org}','${ids.past}','${t.music}','${ids.role}','required',1);
    insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,status) values
      ('${ids.a1}','${org}','${ids.future}','${ids.p1}','${ids.person}','${t.music}','confirmed'),
      ('${ids.a2}','${org}','${ids.future}','${ids.p2}','${ids.person}','${t.music}','confirmed'),
      ('${ids.a3}','${org}','${ids.future}','${ids.p3}','${ids.person}','${t.music}','pending'),
      ('${ids.aPast}','${org}','${ids.past}','${ids.pPast}','${ids.person}','${t.music}','confirmed');`);
});
afterAll(async () => await w.db.close());

describe("suspender una cuenta", () => {
  it("sus futuras confirmadas dejan de contar como confirmadas y quedan para revisión; la pasada no se toca", async () => {
    await status(U.musicCollab, "suspended");
    for (const a of [ids.a1, ids.a2]) {
      const r = await asg(a);
      expect(r.status).toBe("pending");
      expect(r.review_reason).toBe("account_suspended");
    }
    expect((await asg(ids.a3)).status).toBe("pending");
    expect((await asg(ids.aPast)).status).toBe("confirmed");
    expect((await asg(ids.aPast)).review_reason).toBeNull();
  });

  it("la cobertura lo ve: el puesto crítico ya no figura confirmado", async () => {
    const s = await staffing(ids.future);
    const pos = s.teams.flatMap((t) => t.positions);
    const crit = pos.find((p) => p.id === ids.p1);
    expect(crit?.assignment?.status).toBe("pending");
  });

  it("avisa a los Responsables del equipo y a Programa, no a otros equipos", async () => {
    expect(await notices(U.musicResp, "suspension_review")).toHaveLength(1);
    expect(await notices(U.programResp, "suspension_review")).toHaveLength(1);
    expect(await notices(U.soundResp, "suspension_review")).toHaveLength(0);
    expect(
      JSON.stringify((await notices(U.musicResp, "suspension_review"))[0]),
    ).toContain("Ana");
  });

  it("queda registrado con autor y fecha", async () => {
    const r = await w.db.query<{
      status: string;
      actor_user_id: string;
      at: string;
      affected_assignments: number;
    }>(
      `select status,actor_user_id,at,affected_assignments from public.account_status_events where user_id='${id(U.musicCollab)}'`,
    );
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]).toMatchObject({
      status: "suspended",
      actor_user_id: id(U.admin),
      affected_assignments: 2,
    });
  });

  it("suspender a quien ya está suspendido no repite avisos ni registros", async () => {
    await status(U.musicCollab, "suspended");
    expect(await notices(U.musicResp, "suspension_review")).toHaveLength(1);
    const r = await w.db.query(
      `select 1 from public.account_status_events where user_id='${id(U.musicCollab)}'`,
    );
    expect(r.rows).toHaveLength(1);
  });

  it("si conducía un equipo se avisa a Administración (menos a quien suspendió)", async () => {
    await status(U.soundResp, "suspended");
    expect(await notices(U.other, "team_lead_suspended")).toHaveLength(1);
    expect(await notices(U.admin, "team_lead_suspended")).toHaveLength(0);
    await status(U.soundResp, "approved");
  });
});

describe("reactivar", () => {
  it("devuelve lo que nadie cubrió y no lo que otra persona ya cubrió", async () => {
    // mientras duró la suspensión, otra persona cubrió el puesto 2
    await w.db.exec(`begin;
      update public.assignments set replaced_by_id='${ids.cover}' where id='${ids.a2}';
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,status)
        values('${ids.cover}','${org}','${ids.future}','${ids.p2}','${ids.other}','${w.teams.music}','pending');
      commit;`);
    await status(U.musicCollab, "approved");
    expect((await asg(ids.a1)).status).toBe("confirmed");
    expect((await asg(ids.a1)).review_reason).toBeNull();
    const a2 = await asg(ids.a2);
    expect(a2.status).toBe("pending");
    expect(a2.replaced_by_id).toBe(ids.cover);
    expect(a2.review_reason).toBeNull();
    expect((await asg(ids.cover)).status).toBe("pending");
  });

  it("queda registrada la reactivación con autor y fecha", async () => {
    const r = await w.db.query<{ status: string }>(
      `select status from public.account_status_events where user_id='${id(U.musicCollab)}' order by at,id`,
    );
    expect(r.rows.map((x) => x.status)).toEqual(["suspended", "reactivated"]);
  });
});

describe("el registro", () => {
  it("lo lee Administración y no otros; no se escribe directo", async () => {
    expect(
      (await w.as(U.admin, `select * from public.account_status_events`)).rows
        .length,
    ).toBeGreaterThan(0);
    expect(
      (await w.as(U.musicResp, `select * from public.account_status_events`))
        .rows,
    ).toHaveLength(0);
    await expect(
      w.as(
        U.admin,
        `insert into public.account_status_events(org_id,user_id,status) values('${org}','${id(U.plain)}','suspended')`,
      ),
    ).rejects.toThrow(/permission denied|row-level/);
  });
});

describe("las marcas de revisión son de la base", () => {
  it("la API no las escribe ni las inserta", async () => {
    for (const stmt of [
      `update public.assignments set review_reason='account_suspended' where id='${ids.a3}'`,
      `update public.assignments set review_prev_status='confirmed' where id='${ids.a3}'`,
    ])
      await expect(w.as(U.admin, stmt)).rejects.toThrow(
        /Forbidden|permission denied/,
      );
    expect((await asg(ids.a3)).review_reason).toBeNull();
  });

  it("al reactivar, una reunión cancelada no vuelve a confirmada", async () => {
    await status(U.musicCollab, "suspended");
    expect((await asg(ids.a1)).review_reason).toBe("account_suspended");
    await w.db.exec(
      `update public.meetings set status='cancelled' where id='${ids.future}'`,
    );
    await status(U.musicCollab, "approved");
    const a1 = await asg(ids.a1);
    expect(a1.status).toBe("pending");
    expect(a1.review_reason).toBeNull();
  });
});
