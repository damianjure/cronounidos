import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, U, org, id, meeting } from "../helpers/e18-world";

// Spec 4: whoever offers the live control learns how it ended. The offer stays
// as refused or expired until they acknowledge it or offer again.
describe("how a hand-over offer ended", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const FROM = U.programResp;
  const TO = U.admin;
  const state = async (who: number) =>
    (
      await x.w.as<{ h: Record<string, unknown> }>(
        who,
        `select public.get_live_relay('${meeting}')->'handover' h`,
      )
    ).rows[0].h;
  const call = (who: number | null, sql: string) =>
    x.outcome(who, `select ${sql}`);
  const offer = () =>
    call(FROM, `public.hand_over_live_control('${meeting}','${id(TO)}')`);
  const decline = (who: number) =>
    call(who, `public.decline_live_handover('${meeting}')`);
  const dismiss = (who: number | null) =>
    call(who, `public.dismiss_live_handover_outcome('${meeting}')`);
  const age = (seconds: number) =>
    x.w.db.exec(
      `update private.live_handover_offers set offered_at=offered_at-interval '${seconds} seconds'`,
    );

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`
      update public.profiles set display_name='Laura Méndez' where user_id='${id(TO)}';
      insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version)
        values('${meeting}','${org}','${id(701)}','running',now(),1);`);
  });
  beforeEach(async () => {
    await x.w.db.exec("delete from private.live_handover_offers");
    expect(await call(FROM, `public.take_live_control('${meeting}')`)).toBe(
      "ALLOWED",
    );
    expect(await offer()).toBe("ALLOWED");
  });
  afterAll(async () => await x.w.db.close());

  it("a refusal is told to who offered, and to nobody else", async () => {
    expect((await state(FROM)).outcome).toBeNull();
    expect(await decline(TO)).toBe("ALLOWED");
    expect(await state(FROM)).toMatchObject({
      pending: false,
      byMe: true,
      outcome: "declined",
      toName: "Laura Méndez",
      toUserId: id(TO),
    });
    for (const who of [TO, U.viewer, U.musicResp]) {
      const seen = await state(who).catch(() => null);
      if (seen)
        expect(seen).toMatchObject({
          outcome: null,
          toName: null,
          toUserId: null,
        });
    }
  });

  it("a refused offer cannot be accepted afterwards", async () => {
    await decline(TO);
    const { rows } = await x.w.as<{ r: { ok: boolean } }>(
      TO,
      `select public.accept_live_handover('${meeting}') r`,
    );
    expect(rows[0].r.ok).toBe(false);
  });

  it("an offer nobody answered is told as expired, also after a late «Ahora no»", async () => {
    await age(121);
    expect((await state(FROM)).outcome).toBe("expired");
    await decline(TO);
    expect((await state(FROM)).outcome).toBe("expired");
  });

  it("cancelling the own offer leaves nothing to tell", async () => {
    expect(await decline(FROM)).toBe("ALLOWED");
    expect(await state(FROM)).toMatchObject({ pending: false, outcome: null });
  });

  it("another Admin does not wipe an answer the person has not read", async () => {
    const grant = `public.permission_grants where subject_user_id='${id(U.soundResp)}' and permission='administer'`;
    await x.w.db.exec(
      `insert into public.permission_grants(org_id,permission,subject_user_id) values('${org}','administer','${id(U.soundResp)}')`,
    );
    await decline(TO);
    expect(await decline(U.soundResp)).toBe("ALLOWED");
    expect((await state(FROM)).outcome).toBe("declined");
    // An offer still waiting can be withdrawn by Administración, as before.
    await offer();
    expect(await decline(U.soundResp)).toBe("ALLOWED");
    expect(await state(FROM)).toMatchObject({ pending: false, outcome: null });
    await x.w.db.exec(`delete from ${grant}`);
  });

  it("a free control offered by Administración can be read by both", async () => {
    await x.w.db.exec(
      "delete from private.live_handover_offers; update private.live_control set controller_user_id=null",
    );
    expect(
      await call(
        TO,
        `public.hand_over_live_control('${meeting}','${id(FROM)}')`,
      ),
    ).toBe("ALLOWED");
    expect(await state(FROM)).toMatchObject({ toMe: true, byMe: false });
    expect(await state(TO)).toMatchObject({ toMe: false, byMe: false });
  });

  it("«Entendido» closes it only for who offered", async () => {
    await decline(TO);
    await dismiss(TO);
    expect((await state(FROM)).outcome).toBe("declined");
    expect(await dismiss(FROM)).toBe("ALLOWED");
    expect((await state(FROM)).outcome).toBeNull();
  });

  it("«Entendido» never withdraws an offer still waiting", async () => {
    expect(await dismiss(FROM)).toBe("ALLOWED");
    expect((await state(FROM)).pending).toBe(true);
  });

  it("offering again replaces the notice with a fresh offer", async () => {
    await decline(TO);
    expect(await offer()).toBe("ALLOWED");
    expect(await state(FROM)).toMatchObject({ pending: true, outcome: null });
    expect(await state(TO)).toMatchObject({ pending: true, toMe: true });
  });

  it("says nothing once the control changed hands", async () => {
    await decline(TO);
    await call(TO, `public.take_live_control('${meeting}')`);
    expect((await state(FROM)).outcome).toBeNull();
  });

  it("another church, someone who does not operate and anon cannot close it", async () => {
    await decline(TO);
    for (const who of [U.foreignAdmin, U.musicCollab, null])
      expect(await dismiss(who)).toMatch(/Forbidden|denied/i);
    expect((await state(FROM)).outcome).toBe("declined");
  });
});
