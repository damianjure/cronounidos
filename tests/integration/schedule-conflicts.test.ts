import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// E18 T7 (S4): authorizing an overlap with a reason belongs to the Responsable
// of an involved team, Responsable de Programa and Administración; the mere
// individual faculty «Puede asignar» does not grant it.
describe("who can authorize a schedule overlap with a reason", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  let m: string;
  let fingerprint: string;
  const reason = "La persona acordó cubrir ambos momentos";
  const guitar = id(910),
    mic = id(911);

  beforeAll(async () => {
    x = await e18World();
    m = id(920);
    const rev = id(921),
      block = id(922);
    await x.w.db.exec(`
      insert into public.roles(id,org_id,team_id,name) values
        ('${guitar}','${org}','${x.teams.music}','Guitarra'),('${mic}','${org}','${x.teams.sound}','Micrófono');
      insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${x.teams.sound}','${P.musicCollab}') on conflict do nothing;
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${m}','${org}','Ensayo','${"2030-01-05"}','10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
        values('${rev}','${org}','${m}',1,'${id(U.admin)}','2030-01-05 13:00+00','Ensayo','2030-01-05','10:00');
      insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds) values('${block}','${org}','${rev}','Alabanza',1,3600);
      update public.meetings set draft_revision_id='${rev}' where id='${m}';
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
        ('${id(930)}','${org}','${m}','${x.teams.music}','${guitar}','critical',1),
        ('${id(931)}','${org}','${m}','${x.teams.sound}','${mic}','critical',1);
      insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id) values
        ('${org}','${m}','${id(930)}','${P.musicCollab}','${x.teams.music}','${guitar}'),
        ('${org}','${m}','${id(931)}','${P.musicCollab}','${x.teams.sound}','${mic}');`);
    // «Puede asignar» + read_people on both teams for the collaborators.
    for (const [u, t] of [
      [U.musicCollab, x.teams.music],
      [U.musicCollab, x.teams.sound],
      [U.soundCollab, x.teams.sound],
      [U.soundCollab, x.teams.music],
    ] as const)
      await x.w.db.exec(
        `insert into public.member_faculties(org_id,team_id,user_id,faculty) values('${org}','${t}','${id(u)}','assign') on conflict do nothing`,
      );
    const found = await x
      .rows(U.admin, `select fingerprint from private.staffing_pairs('${m}')`)
      .catch(() => null);
    fingerprint =
      (found as { fingerprint: string }[] | null)?.[0]?.fingerprint ??
      (
        await x.w.db.query<{ fingerprint: string }>(
          `select fingerprint from private.staffing_pairs('${m}')`,
        )
      ).rows[0].fingerprint;
  });
  afterAll(async () => await x.w.db.close());

  const justify = (who: number) =>
    x.outcome(
      who,
      `select public.justify_staffing_conflict('${m}','${fingerprint}','${reason}')`,
    );

  it("an individual «Puede asignar» does not authorize the overlap", async () => {
    expect(await justify(U.soundCollab)).toMatch(/Forbidden/);
    expect(await justify(U.musicCollab)).toMatch(/Forbidden/);
    expect(
      (
        await x.w.db.query(
          `select 1 from private.staffing_exceptions where fingerprint='${fingerprint}'`,
        )
      ).rows,
    ).toHaveLength(0);
  });

  it("a person with no relation to the teams cannot", async () => {
    expect(await justify(U.plain)).toMatch(/Forbidden/);
  });

  it("the Responsable of an involved team can", async () => {
    expect(await justify(U.soundResp)).toBe("ALLOWED");
    expect(
      (
        await x.w.db.query<{ approved_by: string }>(
          `select approved_by from private.staffing_exceptions where fingerprint='${fingerprint}'`,
        )
      ).rows,
    ).toEqual([{ approved_by: id(U.soundResp) }]);
  });

  it("Administración and Responsable de Programa can too", async () => {
    await x.w.db.exec(`delete from private.staffing_exceptions`);
    expect(await justify(U.admin)).toBe("ALLOWED");
    await x.w.db.exec(`delete from private.staffing_exceptions`);
    expect(await justify(U.programResp)).toBe("ALLOWED");
  });

  it("the reason is still required", async () => {
    await x.w.db.exec(`delete from private.staffing_exceptions`);
    expect(
      await x.outcome(
        U.admin,
        `select public.justify_staffing_conflict('${m}','${fingerprint}','corto')`,
      ),
    ).toMatch(/Invalid justification/);
  });
});

// Owner decision 23/12/2026: a post lasts the whole meeting, so the same
// person's activity inside it is not an overlap.
describe("what counts as a schedule overlap", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const guitar = id(910);
  const meeting = async (n: number) => {
    await x.w.db.exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(n)}','${org}','Culto ${n}','2030-01-05','10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
        values('${id(n + 1)}','${org}','${id(n)}',1,'${id(U.admin)}','2030-01-05 13:00+00','Culto','2030-01-05','10:00');
      insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds) values('${id(n + 2)}','${org}','${id(n + 1)}','Alabanza',1,3600);
      update public.meetings set draft_revision_id='${id(n + 1)}' where id='${id(n)}';`);
    return { id: id(n), block: id(n + 2) };
  };
  const post = (m: string, n: number) =>
    x.w.db.exec(`
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
        values('${id(n)}','${org}','${m}','${x.teams.music}','${guitar}','critical',1);
      insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id)
        values('${org}','${m}','${id(n)}','${P.musicCollab}','${x.teams.music}','${guitar}');`);
  const activity = (block: string, name: string) =>
    x.w.db.exec(`
      insert into public.block_parts(org_id,block_id,client_key,title,sort_order,duration_seconds,person_id)
        values('${org}','${block}',gen_random_uuid(),'${name}',1,600,'${P.musicCollab}');`);
  const kinds = async (m: string) =>
    (
      await x.w.db.query<{ kinds: string }>(
        `select least(first_kind,second_kind)||' / '||greatest(first_kind,second_kind) kinds from private.staffing_pairs('${m}') order by 1`,
      )
    ).rows.map((r) => r.kinds);

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(
      `insert into public.roles(id,org_id,team_id,name) values('${guitar}','${org}','${x.teams.music}','Guitarra')`,
    );
  });
  afterAll(async () => await x.w.db.close());

  it("a post and an activity of the same meeting are not one", async () => {
    const m = await meeting(1000);
    await post(m.id, 1010);
    await activity(m.block, "Dirige una canción");
    expect(await kinds(m.id)).toEqual([]);

    // Two activities at the same time still are.
    await x.w.db.exec(`
      insert into public.block_subactivities(org_id,block_id,client_key,title,person_id,offset_seconds,duration_seconds)
        values('${org}','${m.block}',gen_random_uuid(),'Prueba de sonido','${P.musicCollab}',0,600);`);
    expect(await kinds(m.id)).toEqual(["Actividad paralela / Parte"]);
  });

  it("a post here and an activity in another meeting at that time still are", async () => {
    // Only a published meeting is compared from another one.
    await x.w.db.exec(`
      update public.meeting_revisions set published_at=now() where id='${id(1001)}';
      update public.meetings set published_revision_id='${id(1001)}',status='published' where id='${id(1000)}';`);
    const other = await meeting(1020);
    await activity(other.block, "Lectura");
    expect(await kinds(other.id)).toEqual(
      expect.arrayContaining(["Parte / Puesto de reunión"]),
    );
  });
});
