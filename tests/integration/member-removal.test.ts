import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 E17 T5 (S5): retirar a un Integrante de un equipo. Conserva la cuenta y los
// demás equipos, quita sus asignaciones futuras de ese equipo (también las
// confirmadas), avisa a la persona, al Responsable y a Programa, y deja el
// registro con autor y fecha.
let w: World;
const ids = {
  person: id(600),
  other: id(601),
  role: id(610),
  futureMeeting: id(620),
  pastMeeting: id(621),
  posFuture: id(630),
  posPast: id(631),
  posSound: id(632),
  posOther: id(633),
  asgFuture: id(640),
  asgPast: id(641),
  asgSound: id(642),
  asgOther: id(643),
};
const remove = (by: number, team: string, person = ids.person) =>
  w.as(
    by,
    `select public.remove_team_member('${org}','${team}','${person}') as r`,
  );
const asg = async (a: string) =>
  (
    await w.db.query<{ status: string; replaced_by_id: string | null }>(
      `select status,replaced_by_id from public.assignments where id='${a}'`,
    )
  ).rows[0];
const notices = async (user: number, kind: string) =>
  (
    await w.db.query<{ payload_json: Record<string, unknown> }>(
      `select payload_json from public.assignment_notifications where user_id='${id(user)}' and kind='${kind}'`,
    )
  ).rows;
const inTeam = async (team: string, person = ids.person) =>
  (
    await w.db.query(
      `select 1 from public.team_memberships where team_id='${team}' and person_id='${person}'`,
    )
  ).rows.length === 1;

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.musicCollab, null, [
    { team: t.music, level: "collaborator" },
    { team: t.sound, level: "collaborator" },
  ]);
  await w.db.exec(`
    insert into public.people(id,org_id,first_name,last_name) values
      ('${ids.person}','${org}','Ana','Ficticia'),('${ids.other}','${org}','Beto','Ficticio');
    update public.profiles set person_id='${ids.person}', org_id='${org}' where user_id='${id(U.musicCollab)}';
    insert into public.team_memberships(org_id,team_id,person_id) values
      ('${org}','${t.music}','${ids.person}'),('${org}','${t.sound}','${ids.person}'),('${org}','${t.music}','${ids.other}');
    insert into public.roles(id,org_id,team_id,name) values('${ids.role}','${org}',null,'Apoyo');
    insert into public.meetings(id,org_id,title,date,start_local_time) values
      ('${ids.futureMeeting}','${org}','Futura',current_date+5,'10:00'),
      ('${ids.pastMeeting}','${org}','Pasada',current_date-5,'10:00');
    insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
      ('${ids.posFuture}','${org}','${ids.futureMeeting}','${t.music}','${ids.role}','required',1),
      ('${ids.posPast}','${org}','${ids.pastMeeting}','${t.music}','${ids.role}','required',1),
      ('${ids.posSound}','${org}','${ids.futureMeeting}','${t.sound}','${ids.role}','required',3),
      ('${ids.posOther}','${org}','${ids.futureMeeting}','${t.music}','${ids.role}','required',2);
    insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,status) values
      ('${ids.asgFuture}','${org}','${ids.futureMeeting}','${ids.posFuture}','${ids.person}','${t.music}','confirmed'),
      ('${ids.asgPast}','${org}','${ids.pastMeeting}','${ids.posPast}','${ids.person}','${t.music}','confirmed'),
      ('${ids.asgSound}','${org}','${ids.futureMeeting}','${ids.posSound}','${ids.person}','${t.sound}','confirmed'),
      ('${ids.asgOther}','${org}','${ids.futureMeeting}','${ids.posOther}','${ids.other}','${t.music}','confirmed');`);
});
afterAll(async () => await w.db.close());

describe("retirar a un Integrante", () => {
  it("quien no gestiona asignaciones del equipo no puede", async () => {
    for (const who of [U.soundResp, U.plain, U.musicCollab])
      await expect(remove(who, w.teams.music)).rejects.toThrow(/Forbidden/);
    expect(await inTeam(w.teams.music)).toBe(true);
  });

  it("anon no ejecuta la función", async () => {
    await expect(
      w.as(
        null,
        `select public.remove_team_member('${org}','${w.teams.music}','${ids.person}')`,
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("quita la asignación futura confirmada, deja la pasada y los otros equipos y personas", async () => {
    const r = await remove(U.admin, w.teams.music);
    expect(r.rows[0].r).toMatchObject({ removed_assignments: 1 });
    expect(await inTeam(w.teams.music)).toBe(false);
    expect((await asg(ids.asgFuture)).status).toBe("unavailable");
    expect((await asg(ids.asgPast)).status).toBe("confirmed");
    expect((await asg(ids.asgSound)).status).toBe("confirmed");
    expect((await asg(ids.asgOther)).status).toBe("confirmed");
    expect(await inTeam(w.teams.sound)).toBe(true);
    expect(await inTeam(w.teams.music, ids.other)).toBe(true);
  });

  it("la persona conserva su cuenta y su acceso a otros equipos, y pierde el de este", async () => {
    const roles = (
      await w.db.query<{ team_id: string }>(
        `select team_id from public.area_roles where user_id='${id(U.musicCollab)}'`,
      )
    ).rows.map((x) => x.team_id);
    expect(roles).toEqual([w.teams.sound]);
    const st = await w.db.query<{ status: string }>(
      `select status from public.memberships where user_id='${id(U.musicCollab)}'`,
    );
    expect(st.rows[0].status).toBe("approved");
  });

  it("avisa a la persona, al Responsable del equipo y a Programa, sin duplicar", async () => {
    expect(await notices(U.musicCollab, "member_removed")).toHaveLength(1);
    const resp = await notices(U.musicResp, "team_left_posts");
    expect(resp).toHaveLength(1);
    expect(JSON.stringify(resp[0])).toContain("Ana");
    expect(await notices(U.programResp, "team_left_posts")).toHaveLength(1);
    expect(await notices(U.soundResp, "team_left_posts")).toHaveLength(0);
  });

  it("queda en el historial con autor, fecha y asignaciones quitadas", async () => {
    const h = await w.db.query<{
      removed_by: string;
      at: string;
      removed_assignments: number;
    }>(
      `select removed_by,at,removed_assignments from public.team_member_removals where person_id='${ids.person}'`,
    );
    expect(h.rows).toHaveLength(1);
    expect(h.rows[0].removed_by).toBe(id(U.admin));
    expect(h.rows[0].removed_assignments).toBe(1);
  });

  it("retirar a quien ya no está no hace nada ni avisa otra vez", async () => {
    await remove(U.admin, w.teams.music);
    expect(await notices(U.musicResp, "team_left_posts")).toHaveLength(1);
    expect(await notices(U.musicCollab, "member_removed")).toHaveLength(1);
  });

  it("la tabla de historial no se escribe directo y un tercero no la lee", async () => {
    await expect(
      w.as(
        U.musicResp,
        `insert into public.team_member_removals(org_id,team_id,person_id,removed_by) values('${org}','${w.teams.music}','${ids.other}','${id(U.musicResp)}')`,
      ),
    ).rejects.toThrow(/permission denied|row-level/);
    const r = await w.as(U.plain, `select * from public.team_member_removals`);
    expect(r.rows).toHaveLength(0);
  });

  it("la API ya no borra la nómina directo, y quien retira también quita el acceso de la cuenta", async () => {
    await expect(
      w.as(
        U.musicResp,
        `delete from public.team_memberships where team_id='${w.teams.music}' and person_id='${ids.other}'`,
      ),
    ).rejects.toThrow(/permission denied/);
    // Integrante con la facultad «manejar integrantes»: al retirar de la nómina se va también el acceso (05/12/2026).
    await w.save(U.plain, null, [
      { team: w.teams.music, level: "collaborator" },
    ]);
    await w.as(
      U.musicResp,
      `select public.set_member_faculty('${org}','${w.teams.music}','${id(U.plain)}','manage_members',true)`,
    );
    await w.db.exec(
      `update public.profiles set person_id='${ids.other}', org_id='${org}' where user_id='${id(U.soundCollab)}'`,
    );
    await w.save(U.soundCollab, null, [
      { team: w.teams.music, level: "collaborator" },
    ]);
    await remove(U.plain, w.teams.music, ids.other);
    expect(await inTeam(w.teams.music, ids.other)).toBe(false);
    const still = await w.db.query(
      `select 1 from public.area_roles where team_id='${w.teams.music}' and user_id='${id(U.soundCollab)}'`,
    );
    expect(still.rows).toHaveLength(0);
  });

  it("una reunión de hoy que ya empezó o una finalizada no se toca", async () => {
    await w.db.exec(`
      insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${ids.person}');
      insert into public.meetings(id,org_id,title,date,start_local_time,status) values
        ('${id(650)}','${org}','Hoy temprano',(now() at time zone 'America/Argentina/Buenos_Aires')::date,'00:00','draft');
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
        ('${id(651)}','${org}','${id(650)}','${w.teams.music}','${ids.role}','required',1);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,status) values
        ('${id(652)}','${org}','${id(650)}','${id(651)}','${ids.person}','${w.teams.music}','confirmed');`);
    await remove(U.admin, w.teams.music);
    expect((await asg(id(652))).status).toBe("confirmed");
  });
});

// 23/12/2026: the freed post was told as the person's own «no puede».
describe("dejar el equipo no es responder «No puedo»", () => {
  const admin = async <T>(sql: string) =>
    (await w.as(U.admin, sql)).rows[0] as T;
  type Post = {
    id: string;
    assignment: { status: string; leftTeam?: boolean } | null;
    history: { leftTeam?: boolean }[];
  };
  const post = async (position: string) => {
    const { r } = await admin<{ r: { teams: { positions: Post[] }[] } }>(
      `select public.get_meeting_staffing('${ids.futureMeeting}') as r`,
    );
    return r.teams.flatMap((t) => t.positions).find((p) => p.id === position)!;
  };

  it("el puesto sigue libre y dice que la persona dejó el equipo", async () => {
    const freed = await post(ids.posFuture);
    expect(freed.assignment).toMatchObject({
      status: "unavailable",
      leftTeam: true,
    });
    expect(freed.history[0].leftTeam).toBe(true);
    expect((await post(ids.posSound)).assignment?.leftTeam).toBe(false);
  });

  it("Historial cuenta la salida y no un «no puede»", async () => {
    const { r } = await admin<{
      r: { rows: { kind: string; detail: { status?: string } }[] };
    }>(`select public.action_history('${org}',null,'assignments') as r`);
    const kinds = r.rows.map((row) => `${row.kind}:${row.detail.status ?? ""}`);
    expect(kinds).toContain("removed_from_team:");
    expect(kinds).not.toContain("changed:unavailable");
  });

  it("quien cubre el puesto recibe un aviso con el puesto, y ninguno de «no puede»", async () => {
    const told = await w.db.query(
      `select kind::text, payload_json->'count' as count, payload_json->'assignmentIds' as posts from public.assignment_notifications where user_id='${id(U.musicResp)}' and kind::text in ('planner_unavailable_response','replacement_needed','team_left_posts') and payload_json::text like '%${ids.asgFuture}%'`,
    );
    expect(told.rows).toEqual([
      { kind: "team_left_posts", count: 1, posts: [ids.asgFuture] },
    ]);
  });

  it("nadie llama directo a la función interna", async () => {
    for (const who of [U.admin, null])
      await expect(
        w.as(who, `select private.left_with_team('${ids.asgFuture}')`),
      ).rejects.toThrow(/permission denied/);
  });

  it("Reportes no lo cuenta; un «no puedo» de verdad, sí", async () => {
    await w.db.exec(
      `insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
         values('${id(660)}','${org}','${ids.futureMeeting}',1,'${id(U.admin)}',now()+interval '5 days','Futura',current_date+5,'10:00',now());
       update public.meetings set published_revision_id='${id(660)}',status='published' where id='${ids.futureMeeting}'`,
    );
    const people = async () =>
      (
        await admin<{ r: { people: { person: string; declined: number }[] } }>(
          `select public.admin_report('${org}',current_date,current_date+30) as r`,
        )
      ).r.people;
    const ana = async () =>
      (await people()).find((p) => p.person === "Ana Ficticia")?.declined ?? 0;
    expect(await ana()).toBe(0);
    await w.db.exec(
      `update public.assignments set status='pending' where id='${ids.asgFuture}';
       update public.assignments set status='unavailable', responded_at=clock_timestamp()+interval '1 second' where id='${ids.asgFuture}'`,
    );
    expect(await ana()).toBe(1);
    expect((await post(ids.posFuture)).assignment?.leftTeam).toBe(false);
  });

  it("cubrir después el puesto no trae de vuelta el «no puede»", async () => {
    const person = id(670);
    const position = id(671);
    const old = id(672);
    const taker = id(673);
    await w.db.exec(`
      insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Caro','Ficticia');
      insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${person}');
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
        ('${position}','${org}','${ids.futureMeeting}','${w.teams.music}','${ids.role}','required',9);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,status) values
        ('${old}','${org}','${ids.futureMeeting}','${position}','${person}','${w.teams.music}','confirmed');`);
    await remove(U.admin, w.teams.music, person);
    const { r: gone } = await admin<{ r: { leftTeam: boolean }[] }>(
      `select public.team_stepped_down('${org}','${w.teams.music}','${ids.futureMeeting}') as r`,
    );
    expect(gone.some((g) => g.leftTeam)).toBe(true);
    await w.db.exec(`
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,status) values
        ('${taker}','${org}','${ids.futureMeeting}','${position}','${ids.other}','${w.teams.music}','pending');
      update public.assignments set replaced_by_id='${taker}' where id='${old}'`);
    const audit = await w.db.query(
      `select 1 from public.assignment_events where assignment_id='${old}' and event='changed' and details_json->>'status'='unavailable'`,
    );
    // The table keeps both; Historial tells neither.
    expect(audit.rows).toHaveLength(2);
    const { r } = await admin<{
      r: { total: number; rows: { kind: string; subject: string }[] };
    }>(`select public.action_history('${org}',null,'assignments') as r`);
    expect(
      r.rows
        .filter((row) => row.subject === "Caro Ficticia")
        .map((row) => row.kind)
        .sort(),
    ).toEqual(["created", "removed_from_team"]);
    expect(r.total).toBe(r.rows.length);
  });
});
