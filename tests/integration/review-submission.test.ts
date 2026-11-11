import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { reviewPanelState } from "@/lib/editor/review";
import { emptyBlock } from "@/lib/editor/model";

// Slice 12 (S6): «Enviar a revisión». A Colabora who prepares the draft hands it
// to whoever holds `publish`; the draft is reviewed and published (or returned)
// as a whole. One grouped notice per meeting, never private content.
const id = (n: number) =>
  `9c000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("review submission", () => {
  let db: PGlite;
  const org = id(100);
  const admin = 1,
    programResp = 2,
    programCollab = 3,
    programViewer = 4,
    outsider = 5,
    musicResp = 6,
    programCollab2 = 7;
  let program = "",
    music = "";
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
  const review = async (who: number | null) =>
    (await actor(who, `select public.get_meeting_review('${meeting}') r`))
      .rows[0].r as Record<string, unknown> | null;
  const meetingState = async () =>
    (
      await db.query<{
        published: string | null;
        version: number;
        draft: string | null;
      }>(
        `select published_revision_id published, version, draft_revision_id draft from public.meetings where id='${meeting}'`,
      )
    ).rows[0];
  const notices = async (user: number) =>
    (
      await db.query<{
        kind: string;
        payload_json: Record<string, unknown>;
        read_at: string | null;
      }>(
        `select kind::text, payload_json, read_at from public.assignment_notifications where user_id='${id(user)}' and kind::text='review_pending'`,
      )
    ).rows;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(
      `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
    );
    for (const f of readdirSync("supabase/migrations").sort())
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
    const users = [1, 2, 3, 4, 5, 6, 7];
    await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','review');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")};
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(admin)}','administer',null);
 select private.ensure_base_teams('${org}');`);
    const team = async (key: string) =>
      (
        await db.query<{ id: string }>(
          `select id from public.teams where org_id='${org}' and area_key='${key}'`,
        )
      ).rows[0].id;
    program = await team("program");
    music = await team("music");
    await save(programResp, [{ team: program, level: "responsible" }]);
    await save(programCollab, [{ team: program, level: "collaborator" }]);
    await save(programCollab2, [{ team: program, level: "collaborator" }]);
    await save(programViewer, [{ team: program, level: "viewer" }]);
    await save(musicResp, [{ team: music, level: "responsible" }]);
    // A published meeting the draft is then edited against.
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
    version = (await meetingState()).version;
  });
  afterAll(async () => await db.close());

  describe("previous behavior", () => {
    it("Colabora still saves the draft and cannot publish; Responsable still publishes", async () => {
      await saveDraft(programCollab, "Borrador previo");
      const draft = (await meetingState()).draft;
      expect(draft).not.toBeNull();
      expect(
        await outcome(
          programCollab,
          `select public.publish_revision('${meeting}','${draft}',${version})`,
        ),
      ).toMatch(/Publish permission required/);
      expect(
        await outcome(
          programResp,
          `select public.publish_revision('${meeting}','${draft}',${version})`,
        ),
      ).toBe("ALLOWED");
      version = (await meetingState()).version;
    });
  });

  describe("who can send to review", () => {
    it("lets a Colabora who edits send the draft; the published meeting does not change", async () => {
      await saveDraft(programCollab, "Cambios para revisar");
      const before = await meetingState();
      expect(await submit(programCollab)).toBe("ALLOWED");
      const after = await meetingState();
      expect(after.published).toBe(before.published);
      expect(after.version).toBe(before.version);
      expect(after.draft).toBe(before.draft);
      const r = await review(programCollab);
      expect(r).toMatchObject({ status: "pending", stale: false });
      expect(r?.submittedAt).toBeTruthy();
    });
    it("denies viewers, outsiders and anon, and needs a draft and the current version", async () => {
      for (const who of [programViewer, outsider, null]) {
        expect(await submit(who)).not.toBe("ALLOWED");
      }
      expect(await submit(programViewer)).toMatch(/Forbidden/);
      expect(
        await outcome(
          programCollab2,
          `select public.submit_meeting_for_review('${meeting}',${version + 5})`,
        ),
      ).toMatch(/Version conflict/);
    });
    it("denies a meeting with no draft", async () => {
      const created = await actor(
        admin,
        `select public.create_editor_meeting('${org}','${metadata}'::jsonb,null) r`,
      );
      const other = created.rows[0].r as { meetingId: string; version: number };
      await actor(
        admin,
        `select public.publish_editor_snapshot('${other.meetingId}',${other.version},'${metadata}'::jsonb,'${blocks("X")}'::jsonb)`,
      );
      const editor = (
        await actor(
          programCollab,
          `select public.get_editor_snapshot('${other.meetingId}') s`,
        )
      ).rows[0].s as {
        revisionId: string | null;
        publishedRevisionId: string | null;
      };
      // The API falls back to published content, but it is not a draft to send.
      expect(editor.revisionId).toBe(editor.publishedRevisionId);
      expect(
        reviewPanelState({
          ...editor,
          canPublish: false,
          review: null,
          dirty: false,
          busy: false,
          blockCount: 1,
        }).showSubmit,
      ).toBe(false);
      const v = (
        await db.query<{ version: number }>(
          `select version from public.meetings where id='${other.meetingId}'`,
        )
      ).rows[0].version;
      expect(
        await outcome(
          programCollab,
          `select public.submit_meeting_for_review('${other.meetingId}',${v})`,
        ),
      ).toMatch(/Draft revision required/);
    });
  });

  describe("grouped notice", () => {
    it("tells each publisher once, not the sender nor others, with no private content", async () => {
      const adminNotes = await notices(admin);
      const respNotes = await notices(programResp);
      expect(adminNotes).toHaveLength(1);
      expect(respNotes).toHaveLength(1);
      for (const who of [
        programCollab,
        programCollab2,
        programViewer,
        musicResp,
        outsider,
      ]) {
        expect(await notices(who)).toHaveLength(0);
      }
      expect(Object.keys(respNotes[0].payload_json).sort()).toEqual([
        "date",
        "title",
      ]);
    });
    it("sending again while pending adds nothing, even after editing the draft", async () => {
      expect(await submit(programCollab)).toBe("ALLOWED");
      await saveDraft(programCollab2, "Otra edición");
      expect(await submit(programCollab2)).toBe("ALLOWED");
      expect(await review(programResp)).toMatchObject({ stale: false });
      expect(await notices(admin)).toHaveLength(1);
      expect(await notices(programResp)).toHaveLength(1);
      const r = await review(programResp);
      expect(r).toMatchObject({ status: "pending" });
      const count = (
        await db.query<{ n: number }>(
          `select count(*)::int n from private.meeting_reviews where meeting_id='${meeting}'`,
        )
      ).rows[0].n;
      expect(count).toBe(1);
    });
    it("marks a draft edited after sending as stale", async () => {
      await saveDraft(programCollab2, "Editado después de enviar");
      expect(await review(programResp)).toMatchObject({ stale: true });
    });
  });

  describe("return and publish", () => {
    it("denies returning to a Colabora, a viewer and anon, and requires a reason", async () => {
      for (const who of [programCollab, programViewer, outsider, null]) {
        expect(await ret(who, "No")).not.toBe("ALLOWED");
      }
      expect(await ret(programCollab, "No")).toMatch(/Forbidden/);
      expect(await ret(programResp, "   ")).toMatch(/Invalid/);
      expect(await review(programResp)).toMatchObject({ status: "pending" });
    });
    it("returns with a reason that the sender can read", async () => {
      expect(await ret(programResp, "Falta el horario de ensayo")).toBe(
        "ALLOWED",
      );
      expect(await review(programCollab)).toMatchObject({
        status: "returned",
        returnReason: "Falta el horario de ensayo",
      });
      // Returning needs a pending review.
      expect(await ret(programResp, "Otra vez")).toMatch(/No pending review/);
    });
    it("sending again after a return asks for a new review and a new notice once read", async () => {
      // The earlier notice is still unread: one grouped notice only.
      expect(await submit(programCollab)).toBe("ALLOWED");
      expect(await review(programResp)).toMatchObject({
        status: "pending",
        returnReason: null,
      });
      expect(await notices(programResp)).toHaveLength(1);
      await db.exec(
        `update public.assignment_notifications set read_at=now() where kind::text='review_pending'`,
      );
      expect(await ret(admin, "Revisar de nuevo")).toBe("ALLOWED");
      expect(await submit(programCollab)).toBe("ALLOWED");
      expect(await notices(programResp)).toHaveLength(2);
    });
    it("publishing needs plan and publish and clears the review", async () => {
      const draft = (await meetingState()).draft;
      expect(
        await outcome(
          programCollab,
          `select public.publish_revision('${meeting}','${draft}',${version})`,
        ),
      ).toMatch(/Publish permission required/);
      expect(await review(programResp)).toMatchObject({ status: "pending" });
      expect(
        await outcome(
          programResp,
          `select public.publish_revision('${meeting}','${draft}',${version})`,
        ),
      ).toBe("ALLOWED");
      version = (await meetingState()).version;
      expect(await review(programResp)).toBeNull();
    });
  });

  describe("not public", () => {
    it("is invisible to anon and to people without edit access", async () => {
      await saveDraft(programCollab, "Pendiente oculto");
      expect(await submit(programCollab)).toBe("ALLOWED");
      expect(
        await outcome(null, `select public.get_meeting_review('${meeting}')`),
      ).not.toBe("ALLOWED");
      expect(
        await outcome(
          outsider,
          `select public.get_meeting_review('${meeting}')`,
        ),
      ).toMatch(/Forbidden/);
      expect(
        await outcome(null, `select * from private.meeting_reviews`),
      ).not.toBe("ALLOWED");
      expect(
        await outcome(programCollab, `select * from private.meeting_reviews`),
      ).not.toBe("ALLOWED");
    });
    it("never shows anon the pending draft or the review while it waits", async () => {
      // A draft block name that exists only in the pending draft.
      await saveDraft(programCollab, "Solo en el borrador pendiente");
      expect(await submit(programCollab)).toBe("ALLOWED");
      expect(await review(programResp)).toMatchObject({ status: "pending" });
      for (const table of [
        "private.meeting_reviews",
        "public.meetings",
        "public.meeting_revisions",
        "public.meeting_blocks",
      ])
        expect([table, await outcome(null, `select * from ${table}`)]).toEqual([
          table,
          expect.stringMatching(/permission denied/),
        ]);
      const agenda = await actor(
        null,
        `select activity from public.public_agenda('${meeting}')`,
      );
      expect(agenda.rows.length).toBeGreaterThan(0);
      expect(JSON.stringify(agenda.rows)).not.toContain("borrador pendiente");
    });
  });

  // V2 etapa 1 (S3): a draft edited after it was sent cannot be published
  // until it is sent again; publishing with no pending review is unchanged.
  describe("stale review", () => {
    const publishSnapshot = (who: number, name: string) =>
      outcome(
        who,
        `select public.publish_editor_snapshot('${meeting}',${version},'${metadata}'::jsonb,'${blocks(name)}'::jsonb)`,
      );
    it("is refused by both publish entry points and nothing changes", async () => {
      await saveDraft(programCollab, "Para revisar");
      expect(await submit(programCollab)).toBe("ALLOWED");
      await saveDraft(programCollab2, "Editado después de enviar");
      expect(await review(programResp)).toMatchObject({ stale: true });
      const before = await meetingState();
      const draft = before.draft;
      expect(
        await outcome(
          programResp,
          `select public.publish_revision('${meeting}','${draft}',${version})`,
        ),
      ).toMatch(/Review out of date/);
      expect(await publishSnapshot(programResp, "Directo")).toMatch(
        /Review out of date/,
      );
      expect(await meetingState()).toEqual(before);
      expect(await review(programResp)).toMatchObject({
        status: "pending",
        stale: true,
      });
    });
    it("a drafter without publish gets the permission error and the review is untouched", async () => {
      const covered = () =>
        db.query(
          `select submitted_version from private.meeting_reviews where meeting_id='${meeting}'`,
        );
      const before = (await covered()).rows;
      expect(await publishSnapshot(programCollab, "No puede")).toMatch(
        /Publish permission required/,
      );
      expect((await covered()).rows).toEqual(before);
    });
    it("is allowed again after the sender sends it again", async () => {
      expect(await submit(programCollab2)).toBe("ALLOWED");
      expect(await review(programResp)).toMatchObject({ stale: false });
      expect(await publishSnapshot(programResp, "Ya reenviado")).toBe(
        "ALLOWED",
      );
      version = (await meetingState()).version;
      expect(await review(programResp)).toBeNull();
    });
    it("publishing with no pending review keeps working", async () => {
      await saveDraft(programCollab, "Sin revisión");
      expect(await review(programResp)).toBeNull();
      expect(await publishSnapshot(programResp, "Sin revisión")).toBe(
        "ALLOWED",
      );
      version = (await meetingState()).version;
    });
    it("a returned review does not block publishing", async () => {
      await saveDraft(programCollab, "Para devolver");
      expect(await submit(programCollab)).toBe("ALLOWED");
      expect(await ret(programResp, "Falta algo")).toBe("ALLOWED");
      await saveDraft(programCollab, "Corregido sin reenviar");
      expect(await publishSnapshot(programResp, "Corregido")).toBe("ALLOWED");
      version = (await meetingState()).version;
    });
  });
});
