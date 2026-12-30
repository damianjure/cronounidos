import { readdirSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// Ficha 6: an account Admin refused is not «suspendida». The status stays
// 'suspended' (no access rule changes); `rejected_at` tells them apart, and the
// request to be reviewed carries a name only administrators can read.
const migration = readdirSync("supabase/migrations").find((f) =>
  f.endsWith("_cuenta_no_aprobada.sql"),
)!;
const KIND = "account_review_requested";
const NEW = 14; // refused: asked for access and never had it
const OLD = { refused: 15, hadAccess: 16, undated: 17 };

const row = async (w: World, user: number) =>
  (
    await w.db.query<{ status: string; rejected_at: Date | null }>(
      `select status, rejected_at from public.memberships where org_id='${org}' and user_id='${id(user)}'`,
    )
  ).rows[0];
const setStatus = (w: World, by: number, user: number, status: string) =>
  w.as(
    by,
    `select public.set_member_status('${org}','${id(user)}','${status}')`,
  );
const approve = (w: World, by: number, user: number) =>
  w.as(by, `select public.approve_member('${org}','${id(user)}','member')`);
const ask = async (w: World, user: number) =>
  (await w.as<{ r: string }>(user, "select public.request_account_review() r"))
    .rows[0].r;
const dismiss = (w: World, by: number | null, user: number) =>
  w.as(by, `select public.dismiss_account_review('${org}','${id(user)}')`);
/** What `reader` reads of the review notices, through RLS. */
const read = async (w: World, reader: number) =>
  (
    await w.as<{ payload_json: Record<string, unknown> }>(
      reader,
      `select payload_json from public.assignment_notifications where kind='${KIND}' order by created_at`,
    )
  ).rows.map((r) => r.payload_json);
const resolved = async (w: World) =>
  Object.fromEntries(
    (await read(w, U.admin)).map((n) => [n.requested_by, !!n.resolved]),
  );
/** An account that asked for access and nobody approved yet. */
const pendingAccount = (user: number, name = "Ana") =>
  `update public.profiles set approved_at=null, first_name='${name}', last_name='Ríos', display_name='${name} Ríos' where user_id='${id(user)}';
   update public.memberships set status='pending' where org_id='${org}' and user_id='${id(user)}';`;

describe("a refused account", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.create(1);
    await w.db.exec(pendingAccount(NEW));
    await setStatus(w, U.admin, NEW, "suspended");
    await setStatus(w, U.admin, U.musicCollab, "suspended");
  });
  afterAll(async () => await w.db.close());

  it("keeps the status every rule compares, plus the date it was refused", async () => {
    const got = await row(w, NEW);
    expect(got.status).toBe("suspended");
    expect(got.rejected_at).not.toBeNull();
  });

  it("a real suspension has no such date", async () => {
    expect(await row(w, U.musicCollab)).toEqual({
      status: "suspended",
      rejected_at: null,
    });
  });

  it("has no access at all, and reads only its own membership", async () => {
    const reads = async (user: number) =>
      (
        await w.as<{ memberships: number; orgs: number }>(
          user,
          `select (select count(*)::int from public.memberships) memberships,
                  (select count(*)::int from public.organizations) orgs`,
        )
      ).rows[0];
    // Positive control: an approved account does read the organization.
    expect((await reads(U.plain)).orgs).toBe(1);
    expect(await reads(NEW)).toEqual({ memberships: 1, orgs: 0 });
    expect(await w.can(U.admin, "administer")).toBe(true);
    expect(await w.can(NEW, "administer")).toBe(false);
  });

  it("cannot write its own date nor its status", async () => {
    for (const set of ["rejected_at=null", "status='approved'"])
      await expect(
        w.as(
          NEW,
          `update public.memberships set ${set} where user_id='${id(NEW)}'`,
        ),
      ).rejects.toThrow(/permission denied/);
  });

  it("asks for a review with its name and the date, never the email", async () => {
    expect(await ask(w, NEW)).toBe("sent");
    const notices = await read(w, U.admin);
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({
      title: "Ana Ríos pidió que revisen su cuenta",
      person: "Ana Ríos",
      requested_by: id(NEW),
      rejected_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
    expect(notices[0]).not.toHaveProperty("email");
  });

  it("the name is read by nobody else", async () => {
    for (const user of [
      NEW,
      U.plain,
      U.musicResp,
      U.programResp,
      U.pastor,
      U.foreignAdmin,
    ])
      expect(await read(w, user), `user ${user}`).toEqual([]);
  });

  it("whoever stops being Admin stops reading the notice they received", async () => {
    await w.save(U.other, "admin");
    expect(await ask(w, U.musicCollab)).toBe("sent");
    expect(await read(w, U.other)).toHaveLength(1);
    await w.save(U.other, null);
    expect(await read(w, U.other)).toEqual([]);
  });

  it("a suspended account asks with no refusal date", async () => {
    const own = (await read(w, U.admin)).find(
      (n) => n.requested_by === id(U.musicCollab),
    );
    expect(own).toBeDefined();
    expect(own).not.toHaveProperty("rejected_on");
  });

  it("only an administrator of that organization may close the request", async () => {
    for (const user of [null, NEW, U.plain, U.musicResp, U.foreignAdmin])
      await expect(dismiss(w, user, NEW), `user ${user}`).rejects.toThrow(
        /Forbidden|permission denied/,
      );
    // Nor by naming the organization they do administer.
    await w.as(
      U.foreignAdmin,
      `select public.dismiss_account_review('${otherOrg}','${id(NEW)}')`,
    );
    expect(await resolved(w)).toEqual({
      [id(NEW)]: false,
      [id(U.musicCollab)]: false,
    });
  });

  it("«Dejarla como está» closes that request only and changes no access", async () => {
    await dismiss(w, U.admin, NEW);
    expect(await resolved(w)).toEqual({
      [id(NEW)]: true,
      [id(U.musicCollab)]: false,
    });
    const got = await row(w, NEW);
    expect(got.status).toBe("suspended");
    expect(got.rejected_at).not.toBeNull();
  });

  it("approving answers the request and drops the date; suspending later is a suspension", async () => {
    await w.db.exec(
      `delete from public.assignment_notifications where kind='${KIND}'`,
    );
    expect(await ask(w, NEW)).toBe("sent");
    expect(await resolved(w)).toEqual({ [id(NEW)]: false });
    await approve(w, U.admin, NEW);
    expect(await row(w, NEW)).toEqual({
      status: "approved",
      rejected_at: null,
    });
    expect(await resolved(w)).toEqual({ [id(NEW)]: true });
    await setStatus(w, U.admin, NEW, "suspended");
    expect(await row(w, NEW)).toEqual({
      status: "suspended",
      rejected_at: null,
    });
  });

  it("the request answered before does not silence the one of the new suspension; a repeated one still waits a day", async () => {
    expect(await ask(w, NEW)).toBe("sent");
    expect((await read(w, U.admin)).map((n) => !!n.resolved)).toEqual([
      true,
      false,
    ]);
    expect(await ask(w, NEW)).toBe("already");
    // Neither does «Dejarla como está» let it insist the same day.
    await dismiss(w, U.admin, NEW);
    expect(await ask(w, NEW)).toBe("already");
  });

  it("a deleted account leaves neither its date nor its name in the notices", async () => {
    await w.db.exec(
      `update public.memberships set rejected_at=now() where user_id='${id(NEW)}'`,
    );
    await w.as(
      U.admin,
      `select public.delete_member_account('${org}','${id(NEW)}',true)`,
    );
    expect(await row(w, NEW)).toEqual({ status: "deleted", rejected_at: null });
    const left = await read(w, U.admin);
    expect(left).toHaveLength(2);
    expect(JSON.stringify(left)).not.toMatch(/Ana|Ríos/);
  });

  it("the patched mail functions stay private, definer and with no search path", async () => {
    const { rows } = await w.db.query<Record<string, unknown>>(
      `select p.proname, p.prosecdef, p.proconfig cfg,
              has_function_privilege('anon', p.oid, 'execute') anon,
              has_function_privilege('authenticated', p.oid, 'execute') auth
         from pg_proc p where p.proname in ('queue_request_mail','request_mail_open') order by 1`,
    );
    const closed = {
      prosecdef: true,
      cfg: ['search_path=""'],
      anon: false,
      auth: false,
    };
    expect(rows).toEqual([
      { proname: "queue_request_mail", ...closed },
      { proname: "request_mail_open", ...closed },
    ]);
  });
});

describe("accounts from before the migration", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.create(4, migration);
    await w.db.exec(
      pendingAccount(OLD.refused) +
        pendingAccount(OLD.hadAccess, "Beto") +
        pendingAccount(OLD.undated, "Caro"),
    );
    for (const user of Object.values(OLD))
      await setStatus(w, U.admin, user, "suspended");
    // One that did have access once, and one whose refusal left no record.
    await w.db.exec(`
      update public.profiles set approved_at=now() where user_id='${id(OLD.hadAccess)}';
      delete from public.account_status_events where user_id='${id(OLD.undated)}';`);
    await ask(w, OLD.refused);
    await setStatus(w, U.admin, U.musicCollab, "suspended");
    await ask(w, U.musicCollab);
    await approve(w, U.admin, U.musicCollab);
    await w.applyFrom(migration);
  });
  afterAll(async () => await w.db.close());

  it("only the one that provably never had access, with a recorded date, becomes «no aprobada»", async () => {
    const event = await w.db.query<{ at: Date }>(
      `select at from public.account_status_events where user_id='${id(OLD.refused)}' and status='suspended'`,
    );
    expect((await row(w, OLD.refused)).rejected_at).toEqual(event.rows[0].at);
    for (const user of [OLD.hadAccess, OLD.undated])
      expect(await row(w, user)).toEqual({
        status: "suspended",
        rejected_at: null,
      });
  });

  it("a request already answered is closed; the one still waiting is not", async () => {
    expect(await resolved(w)).toEqual({
      [id(OLD.refused)]: false,
      [id(U.musicCollab)]: true,
    });
  });
});
