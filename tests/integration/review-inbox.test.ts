import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock } from "@/lib/editor/model";

// Slice 13 (S6): the inbox of drafts waiting for approval, and the notice the
// sender gets when the draft comes back with a reason.
const id = (n: number) =>
  `9d000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("review inbox and return notice", () => {
  let db: PGlite;
  const org = id(100);
  const admin = 1,
    programResp = 2,
    programCollab = 3,
    programCollab2 = 4,
    outsider = 5,
    programViewer = 6;
  let meeting = "";
  let version = 1;

  async function actor(n: number | null, sql: string) {
    await db.exec(
      `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
    );
    try {
      return await db.query<Record<string, unknown>>(sql);
    } finally {
      await db.exec(
        "reset role;select set_config('request.jwt.claim.sub','',false)",
      );
    }
  }
  const outcome = (who: number | null, sql: string) =>
    actor(who, sql).then(
      () => "ALLOWED",
      (e: Error) => e.message,
    );
  const save = (user: number, areas: unknown[]) =>
    actor(
      admin,
      `select public.save_member_access('${org}','${id(user)}',null,null,'${JSON.stringify(areas)}'::jsonb)`,
    );
  const metadata = JSON.stringify({
    title: "Domingo DEMO",
    date: "2026-11-08",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  });
  const blocks = (name: string) => JSON.stringify([emptyBlock(name)]);
  const saveDraft = async (who: number, name: string) => {
    const r = await actor(
      who,
      `select public.save_editor_snapshot('${meeting}',${version},'${metadata}'::jsonb,'${blocks(name)}'::jsonb) s`,
    );
    version = (r.rows[0].s as { version: number }).version;
  };
  const submit = (who: number | null) =>
    outcome(
      who,
      `select public.submit_meeting_for_review('${meeting}',${version})`,
    );
  const ret = (who: number | null, reason: string) =>
    outcome(
      who,
      `select public.return_meeting_review('${meeting}','${reason}')`,
    );
  const pending = async (who: number | null) =>
    (await actor(who, `select public.list_pending_reviews('${org}') r`)).rows[0]
      .r as {
      meetingId: string;
      title: string;
      date: string;
      submittedBy: string | null;
      stale: boolean;
    }[];
  const returned = async (user: number) =>
    (
      await db.query<{
        payload_json: Record<string, unknown>;
        read_at: string | null;
      }>(
        `select payload_json, read_at from public.assignment_notifications where user_id='${id(user)}' and kind::text='review_returned' order by created_at`,
      )
    ).rows;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(
      `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
    );
    for (const f of readdirSync("supabase/migrations").sort())
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
    const users = [1, 2, 3, 4, 5, 6];
    await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','inbox');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now(), display_name='Persona ' || right(user_id::text, 2);
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")};
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(admin)}','administer',null);
 select private.ensure_base_teams('${org}');`);
    const program = (
      await db.query<{ id: string }>(
        `select id from public.teams where org_id='${org}' and area_key='program'`,
      )
    ).rows[0].id;
    await save(programResp, [{ team: program, level: "responsible" }]);
    await save(programCollab, [{ team: program, level: "collaborator" }]);
    await save(programCollab2, [{ team: program, level: "collaborator" }]);
    await save(programViewer, [{ team: program, level: "viewer" }]);
    const created = await actor(
      admin,
      `select public.create_editor_meeting('${org}','${metadata}'::jsonb,null) r`,
    );
    meeting = (created.rows[0].r as { meetingId: string }).meetingId;
    version = (created.rows[0].r as { version: number }).version;
    await actor(
      admin,
      `select public.publish_editor_snapshot('${meeting}',${version},'${metadata}'::jsonb,'${blocks("Publicada")}'::jsonb)`,
    );
    version = (
      await db.query<{ version: number }>(
        `select version from public.meetings where id='${meeting}'`,
      )
    ).rows[0].version;
  });
  afterAll(async () => await db.close());

  describe("previous behavior", () => {
    it("still returns only for plan + publish, with a reason, and only a pending review", async () => {
      await saveDraft(programCollab, "Para devolver");
      expect(await submit(programCollab)).toBe("ALLOWED");
      expect(await ret(programCollab2, "No me toca")).toMatch(/Forbidden/);
      expect(await ret(programResp, "   ")).toMatch(/Invalid reason/);
      expect(await ret(programResp, "Falta el cierre")).toBe("ALLOWED");
      expect(await ret(programResp, "Otra vez")).toMatch(/No pending review/);
    });
  });

  describe("notice to the sender", () => {
    it("tells only the sender, once, with title, date and the reason", async () => {
      const rows = await returned(programCollab);
      expect(rows).toHaveLength(1);
      expect(rows[0].payload_json).toEqual({
        title: "Domingo DEMO",
        date: "2026-11-08",
        reason: "Falta el cierre",
      });
      expect(rows[0].read_at).toBeNull();
      for (const other of [admin, programResp, programCollab2, outsider])
        expect(await returned(other)).toHaveLength(0);
    });
    it("sends a new notice when the draft is returned again after a resend", async () => {
      expect(await submit(programCollab)).toBe("ALLOWED");
      expect(await ret(admin, "Todavía falta")).toBe("ALLOWED");
      const rows = await returned(programCollab);
      expect(rows.map((r) => r.payload_json.reason)).toEqual([
        "Falta el cierre",
        "Todavía falta",
      ]);
    });
    it("does not notify an account that is no longer approved", async () => {
      expect(await submit(programCollab2)).toBe("ALLOWED");
      await db.exec(
        `update public.memberships set status='suspended' where user_id='${id(programCollab2)}'`,
      );
      expect(await ret(programResp, "Sin cuenta")).toBe("ALLOWED");
      expect(await returned(programCollab2)).toHaveLength(0);
      await db.exec(
        `update public.memberships set status='approved' where user_id='${id(programCollab2)}'`,
      );
    });
  });

  describe("pending inbox", () => {
    it("lists nothing while no draft waits", async () => {
      expect(await pending(programResp)).toEqual([]);
    });
    it("lists pending drafts for Responsable de Programa and Admin, with sender and stale flag", async () => {
      await saveDraft(programCollab, "En la bandeja");
      expect(await submit(programCollab)).toBe("ALLOWED");
      for (const who of [programResp, admin]) {
        const rows = await pending(who);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
          meetingId: meeting,
          title: "Domingo DEMO",
          date: "2026-11-08",
          submittedBy: `Persona ${id(programCollab).slice(-2)}`,
          stale: false,
        });
      }
      await saveDraft(programCollab, "Editado después");
      expect((await pending(programResp))[0].stale).toBe(true);
    });
    it("denies Colabora, Solo ve, outsiders and anon", async () => {
      for (const who of [
        programCollab,
        programCollab2,
        programViewer,
        outsider,
      ])
        expect(
          await outcome(who, `select public.list_pending_reviews('${org}')`),
        ).toMatch(/Forbidden/);
      expect(
        await outcome(null, `select public.list_pending_reviews('${org}')`),
      ).not.toBe("ALLOWED");
    });
    it("excludes returned drafts and drops the draft once it is published", async () => {
      expect(await ret(programResp, "Devuelto")).toBe("ALLOWED");
      expect(await pending(programResp)).toEqual([]);
      expect(await submit(programCollab)).toBe("ALLOWED");
      expect(await pending(admin)).toHaveLength(1);
      const draft = (
        await db.query<{ d: string }>(
          `select draft_revision_id d from public.meetings where id='${meeting}'`,
        )
      ).rows[0].d;
      const v = (
        await db.query<{ version: number }>(
          `select version from public.meetings where id='${meeting}'`,
        )
      ).rows[0].version;
      expect(
        await outcome(
          programResp,
          `select public.publish_revision('${meeting}','${draft}',${v})`,
        ),
      ).toBe("ALLOWED");
      expect(await pending(admin)).toEqual([]);
    });
  });
});
