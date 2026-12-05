import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, meeting, id } from "../helpers/e18-world";

// E18 T2 (S1): «No puedo hacerla», «Necesita responsable», propuesta a una
// persona por vez (aceptar, rechazar, cancelar) y avisos.
describe("task: I can't do it / needs a responsible", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const cantDo = (who: number, t: string, reason = "Viajo ese día") =>
    x.outcome(who, `select public.task_cant_do('${t}','${reason}')`);
  const propose = (who: number, t: string, person: string) =>
    x.outcome(
      who,
      `select public.propose_task_responsible('${t}','${person}')`,
    );
  const respond = (who: number, offer: string, accept: boolean) =>
    x.outcome(
      who,
      `select public.respond_task_responsible('${offer}',${accept})`,
    );
  const cancelOffer = (who: number, offer: string) =>
    x.outcome(
      who,
      `select public.cancel_task_responsible_proposal('${offer}')`,
    );
  const offerOf = async (t: string) =>
    (
      await x.w.db.query<{ id: string; status: string }>(
        `select id,status from public.area_task_handoffs where task_id='${t}' order by created_at desc limit 1`,
      )
    ).rows[0];
  const task = async (n: string) =>
    (
      await x.w.db.query<{ needs_responsible: boolean }>(
        `select needs_responsible from public.area_tasks where title='${n}'`,
      )
    ).rows[0];
  const resp = async (t: string) =>
    (
      await x.w.db.query<{ person_id: string }>(
        `select person_id from public.area_task_assignees where task_id='${t}' and is_responsible`,
      )
    ).rows[0]?.person_id;

  beforeAll(async () => {
    x = await e18World();
  });
  afterAll(async () => await x.w.db.close());

  it("keeps the previous behavior: me encargo (claim) still works", async () => {
    const t = await x.task(x.teams.music, "Reclamable", []);
    expect(
      await x.outcome(U.musicCollab, `select public.claim_area_task('${t}')`),
    ).toBe("ALLOWED");
    expect(await resp(t)).toBe(P.musicCollab);
  });

  it("the responsible says «No puedo hacerla»: leaves the task, it needs a responsible and the Responsable is told", async () => {
    const t = await x.task(
      x.teams.music,
      "Sonido de sala",
      [P.musicCollab],
      P.musicCollab,
    );
    expect(await cantDo(U.musicCollab, t)).toBe("ALLOWED");
    expect(await resp(t)).toBeUndefined();
    expect((await task("Sonido de sala")).needs_responsible).toBe(true);
    const n = await x.notices(U.musicResp, "task_needs_responsible");
    expect(n.length).toBe(1);
    expect(n[0].payload_json).toMatchObject({
      activity: "Sonido de sala",
      reason: "Viajo ese día",
    });
    const ev = await x.w.db.query<{ kind: string }>(
      `select kind from public.area_task_events where task_id='${t}'`,
    );
    expect(ev.rows.map((e) => e.kind)).toContain("cant_do");
    // Idempotent: nobody holds it any more, a second call is refused.
    expect(await cantDo(U.musicCollab, t)).toMatch(/Forbidden/);
  });

  it("only the responsible of the task can say it (also after accepting it)", async () => {
    const t = await x.task(
      x.teams.music,
      "Solo yo",
      [P.musicCollab, P.musicResp],
      P.musicResp,
    );
    for (const who of [U.musicCollab, U.soundCollab, U.plain]) {
      expect([who, await cantDo(who, t)]).toEqual([
        who,
        expect.stringMatching(/Forbidden/),
      ]);
    }
    const open = await x.task(x.teams.music, "Aceptada", []);
    await x.w.as(U.musicCollab, `select public.claim_area_task('${open}')`);
    expect(await cantDo(U.musicCollab, open)).toBe("ALLOWED");
  });

  it("without team Responsable the notice goes to Programa and Administración", async () => {
    await x.w.db.exec(
      `delete from public.area_roles where team_id='${x.teams.stream}';
       update public.teams set program_managed=true where id='${x.teams.stream}';
       insert into public.team_memberships(org_id,team_id,person_id) values('${id(100)}','${x.teams.stream}','${P.plain}') on conflict do nothing`,
    );
    const t = await x.task(x.teams.stream, "Cámara 2", [P.plain], P.plain);
    expect(await cantDo(U.plain, t)).toBe("ALLOWED");
    expect(
      (await x.notices(U.programResp, "task_needs_responsible")).length,
    ).toBe(1);
    expect((await x.notices(U.admin, "task_needs_responsible")).length).toBe(1);
  });

  it("proposes one person at a time; the offer is visible as «Necesita responsable»", async () => {
    const t = await x.task(
      x.teams.music,
      "Instrumentos",
      [P.musicCollab],
      P.musicCollab,
    );
    await cantDo(U.musicCollab, t);
    expect(await propose(U.musicCollab, t, P.musicResp)).toMatch(/Forbidden/);
    expect(await propose(U.soundResp, t, P.musicResp)).toMatch(/Forbidden/);
    expect(await propose(U.musicResp, t, P.soundCollab)).toMatch(/Invalid/);
    expect(await propose(U.musicResp, t, P.musicResp)).toBe("ALLOWED");
    expect(await propose(U.musicResp, t, P.musicCollab)).toMatch(/pending/i);
    expect(
      (await x.notices(U.musicResp, "task_responsible_offer")).length,
    ).toBe(1);
    expect((await task("Instrumentos")).needs_responsible).toBe(true);
    const prep = (
      await x.w.as<{
        r: {
          tasks: {
            id: string;
            needsResponsible: boolean;
            offer: { personName: string; mine: boolean } | null;
          }[];
        };
      }>(
        U.musicResp,
        `select public.list_area_prep('${meeting}','${x.teams.music}') r`,
      )
    ).rows[0].r.tasks.find((k) => k.id === t);
    expect(prep?.needsResponsible).toBe(true);
    expect(prep?.offer).toMatchObject({ personName: "Marta Demo", mine: true });
  });

  it("accepting makes the person the responsible; the task stops needing one", async () => {
    const t = await x.task(
      x.teams.music,
      "Letras",
      [P.musicCollab],
      P.musicCollab,
    );
    await cantDo(U.musicCollab, t);
    await propose(U.musicResp, t, P.musicCollab);
    const o = await offerOf(t);
    expect(await respond(U.soundCollab, o.id, true)).toMatch(/Forbidden/);
    expect(await respond(U.musicCollab, o.id, true)).toBe("ALLOWED");
    expect(await resp(t)).toBe(P.musicCollab);
    expect((await task("Letras")).needs_responsible).toBe(false);
    expect((await offerOf(t)).status).toBe("accepted");
    // Idempotent.
    expect(await respond(U.musicCollab, o.id, true)).toBe("ALLOWED");
  });

  it("declining keeps «Necesita responsable» and tells the Responsable", async () => {
    const t = await x.task(
      x.teams.music,
      "Proyección",
      [P.musicCollab],
      P.musicCollab,
    );
    await cantDo(U.musicCollab, t);
    await propose(U.musicResp, t, P.musicCollab);
    const o = await offerOf(t);
    const before = (await x.notices(U.musicResp, "task_responsible_declined"))
      .length;
    expect(await respond(U.musicCollab, o.id, false)).toBe("ALLOWED");
    expect((await task("Proyección")).needs_responsible).toBe(true);
    expect(
      (await x.notices(U.musicResp, "task_responsible_declined")).length,
    ).toBe(before + 1);
    // A new proposal is possible again.
    expect(await propose(U.musicResp, t, P.musicResp)).toBe("ALLOWED");
  });

  it("accept and cancel at the same time: the first saved wins", async () => {
    const t = await x.task(
      x.teams.music,
      "Carrera A",
      [P.musicCollab],
      P.musicCollab,
    );
    await cantDo(U.musicCollab, t);
    await propose(U.musicResp, t, P.musicCollab);
    const o = await offerOf(t);
    expect(await cancelOffer(U.musicResp, o.id)).toBe("ALLOWED");
    expect(await respond(U.musicCollab, o.id, true)).toMatch(
      /pending|Forbidden/i,
    );
    expect(await resp(t)).toBeUndefined();
    const t2 = await x.task(
      x.teams.music,
      "Carrera B",
      [P.musicCollab],
      P.musicCollab,
    );
    await cantDo(U.musicCollab, t2);
    await propose(U.musicResp, t2, P.musicCollab);
    const o2 = await offerOf(t2);
    expect(await respond(U.musicCollab, o2.id, true)).toBe("ALLOWED");
    expect(await cancelOffer(U.musicResp, o2.id)).toMatch(/pending|Forbidden/i);
    expect(await resp(t2)).toBe(P.musicCollab);
  });

  it("someone who claims the task by themselves clears the need and the pending offer", async () => {
    const t = await x.task(
      x.teams.music,
      "Auto reclamo",
      [P.musicCollab],
      P.musicCollab,
    );
    await cantDo(U.musicCollab, t);
    await propose(U.musicResp, t, P.musicResp);
    await x.w.as(U.musicCollab, `select public.claim_area_task('${t}')`);
    expect((await task("Auto reclamo")).needs_responsible).toBe(false);
    expect((await offerOf(t)).status).toBe("cancelled");
  });

  it("a finished task cannot be given up", async () => {
    const t = await x.task(
      x.teams.music,
      "Ya hecha",
      [P.musicCollab],
      P.musicCollab,
    );
    await x.w.as(U.musicResp, `select public.set_area_task_done('${t}',true)`);
    expect(await cantDo(U.musicCollab, t)).toMatch(/Forbidden/);
  });

  it("only people who can see the proposal read it", async () => {
    const t = await x.task(
      x.teams.music,
      "Visibilidad",
      [P.musicCollab],
      P.musicCollab,
    );
    await cantDo(U.musicCollab, t);
    await propose(U.musicResp, t, P.musicResp);
    const seen = async (who: number | null) =>
      x.outcome(who, "select * from public.area_task_handoffs");
    expect(await seen(null)).not.toBe("ALLOWED");
    expect(
      (await x.rows(U.soundCollab, "select * from public.area_task_handoffs"))
        .length,
    ).toBe(0);
    expect(
      (await x.rows(U.musicResp, "select * from public.area_task_handoffs"))
        .length,
    ).toBeGreaterThan(0);
  });
});
