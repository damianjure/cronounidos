import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";

// Slice 7 (S8): hand over the live to the Responsable or Colabora de Programa
// or Admin; only the Responsable de Programa or Admin start and close.
const id = (n: number) =>
  `97000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = "10000000-0000-4000-8000-000000000001";
const [admin, resp, collab, musicCollab, loose, member] = [
  id(1),
  id(2),
  id(3),
  id(4),
  id(5),
  id(6),
];
const START_ONLY = /Only the Responsable or Admin can start or close/;
let db: PGlite;
let programTeam = "";

async function rpc(user: string | null, name: string, args: unknown[]) {
  await db.exec(
    `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ?? ""}',false)`,
  );
  try {
    const r = await db.query<{ result: unknown }>(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(",")}) result`,
      args,
    );
    return r.rows[0].result;
  } finally {
    await db.exec("reset role");
  }
}
const key = (n: number) =>
  `b0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
async function meeting() {
  const meta = {
    title: "Reunión del vivo",
    date: "2029-10-01",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const s = snapshotSchema.parse(
    await rpc(admin, "create_editor_meeting", [org, meta, null]),
  );
  return snapshotSchema.parse(
    await rpc(admin, "publish_editor_snapshot", [
      s.meetingId,
      s.version,
      meta,
      ["Bienvenida", "Alabanza", "Cierre"].map((t, i) => ({
        ...emptyBlock(t),
        clientKey: key(i + 1),
        durationSeconds: 300,
      })),
    ]),
  );
}
const snap = async (u: string, meetingId: string) =>
  liveSnapshot.parse(await rpc(u, "get_live_snapshot", [meetingId]));
async function go(s: LiveSnapshot, command: string, user: string) {
  return liveSnapshot.parse(
    await rpc(user, "transition_live", [
      s.meetingId,
      s.version,
      crypto.randomUUID(),
      command,
    ]),
  );
}
async function started(by = resp) {
  const m = await meeting();
  const s = await go(await snap(by, m.meetingId), "start", by);
  return { m, s };
}
// E15 T8: the Integrante de Programa must be confirmed in the meeting.
const personOf = new Map<string, string>();
async function confirmIn(
  meetingId: string,
  user: string,
  status = "confirmed",
) {
  let person = personOf.get(user);
  if (!person) {
    person = (
      await db.query<{ id: string }>(
        `insert into public.people(org_id,first_name,last_name) values('${org}','Persona','${user.slice(-4)}') returning id`,
      )
    ).rows[0].id;
    personOf.set(user, person);
    await db.exec(
      `update public.profiles set org_id='${org}',person_id='${person}' where user_id='${user}'`,
    );
  }
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,block_id,person_id,status) select '${org}','${meetingId}',b.id,'${person}','${status}' from public.meeting_blocks b join public.meetings m on m.published_revision_id=b.revision_id where m.id='${meetingId}' order by b.sort_order limit 1`,
  );
}
// E15 T9: handing over is an offer; the recipient accepts with one tap.
async function handOver(u: string, meetingId: string, to: string) {
  const r = await rpc(u, "hand_over_live_control", [meetingId, to]);
  await rpc(to, "accept_live_handover", [meetingId]);
  return r;
}
const take = (u: string, meetingId: string) =>
  rpc(u, "take_live_control", [meetingId]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const file of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  const users = [admin, resp, collab, musicCollab, loose, member];
  await db.exec(`insert into auth.users(id,email) values ${users.map((u, i) => `('${u}','lead-${i}@example.invalid')`).join(",")};
update public.profiles set approved_at=now() where user_id in (${users.map((u) => `'${u}'`).join(",")});
insert into public.memberships(org_id,user_id,status) values ${users.map((u) => `('${org}','${u}','approved')`).join(",")};
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values ('${org}','${admin}','administer',null),('${org}','${loose}','operate_live',null);
select private.ensure_base_teams('${org}');`);
  const team = async (area: string) =>
    (
      await db.query<{ id: string }>(
        `select id from public.teams where org_id='${org}' and area_key='${area}'`,
      )
    ).rows[0].id;
  const [program, music] = [await team("program"), await team("music")];
  const level = (user: string, t: string, l: string) =>
    rpc(admin, "save_member_access", [
      org,
      user,
      null,
      null,
      JSON.stringify([{ team: t, level: l }]),
    ]);
  await level(resp, program, "responsible");
  await level(collab, program, "collaborator");
  await level(musicCollab, music, "collaborator");
  await rpc(resp, "set_member_faculty", [
    org,
    program,
    collab,
    "operate_live",
    true,
  ]);
  programTeam = program;
});
afterAll(async () => db.close());

describe("start and close are for the Responsable de Programa or Admin", () => {
  it("the Responsable and Admin start and close", async () => {
    const { s } = await started(resp);
    const done = await go(s, "close", resp);
    expect(done.status).toBe("finished");
    const other = await meeting();
    const run = await go(await snap(admin, other.meetingId), "start", admin);
    expect((await go(run, "close", admin)).status).toBe("finished");
  });
  it("a loose operate_live and another area cannot start", async () => {
    const m = await meeting();
    const ready = await snap(admin, m.meetingId);
    await expect(go(ready, "start", loose)).rejects.toThrow(START_ONLY);
    // No faculty in Música: no operate_live at all, so Forbidden comes first.
    await expect(go(ready, "start", musicCollab)).rejects.toThrow(/Forbidden/);
  });
  it("E15 T8: a Colabora with the faculty starts only if confirmed in that meeting, then operates and closes", async () => {
    const m = await meeting();
    const ready = await snap(admin, m.meetingId);
    await expect(go(ready, "start", collab)).rejects.toThrow(
      /Confirmation required/,
    );
    await confirmIn(m.meetingId, collab, "pending");
    await expect(go(ready, "start", collab)).rejects.toThrow(
      /Confirmation required/,
    );
    await db.exec(
      `update public.assignments set status='confirmed' where meeting_id='${m.meetingId}'`,
    );
    const run = await go(ready, "start", collab);
    expect(run.status).toBe("running");
    const next = await go(run, "next", collab);
    expect((await go(next, "close", collab)).status).toBe("finished");
  });
  it("E15 T8: an unavailable or replaced confirmation does not count", async () => {
    const m = await meeting();
    await confirmIn(m.meetingId, collab, "unavailable");
    await expect(
      go(await snap(admin, m.meetingId), "start", collab),
    ).rejects.toThrow(/Confirmation required/);
  });
  it("a person without any operate_live is still Forbidden", async () => {
    const { s } = await started(resp);
    await expect(go(s, "next", member)).rejects.toThrow(/Forbidden/);
    await expect(go(s, "close", member)).rejects.toThrow(/Forbidden/);
  });
  it("the snapshot tells the console who can start and close", async () => {
    const m = await meeting();
    expect((await snap(resp, m.meetingId)).canLead).toBe(true);
    expect((await snap(admin, m.meetingId)).canLead).toBe(true);
    expect((await snap(collab, m.meetingId)).canLead).toBe(false);
    expect((await snap(loose, m.meetingId)).canLead).toBe(false);
    // E15 T8: the Colabora with the faculty starts and closes but does not
    // interrupt, resume or send changes (those stay with canLead).
    expect((await snap(collab, m.meetingId)).canStartClose).toBe(true);
    expect((await snap(resp, m.meetingId)).canStartClose).toBe(true);
    expect((await snap(loose, m.meetingId)).canStartClose).toBe(false);
  });
});

describe("handing over and taking control", () => {
  it("hands over to a Responsable, a Colabora with the faculty and Admin", async () => {
    const { m } = await started(resp);
    await expect(handOver(resp, m.meetingId, collab)).rejects.toThrow(
      /Invalid recipient/,
    );
    await confirmIn(m.meetingId, collab);
    await handOver(resp, m.meetingId, collab);
    expect(
      (
        (await rpc(collab, "get_live_control", [m.meetingId])) as {
          isMe: boolean;
        }
      ).isMe,
    ).toBe(true);
    // E15 T8: the Integrante does not hand over; Admin can.
    await expect(handOver(collab, m.meetingId, admin)).rejects.toThrow(
      /Forbidden/,
    );
    await handOver(admin, m.meetingId, admin);
    await handOver(admin, m.meetingId, resp);
    expect(
      (
        (await rpc(resp, "get_live_control", [m.meetingId])) as {
          isMe: boolean;
        }
      ).isMe,
    ).toBe(true);
  });
  it("rejects a plain member, a loose grant and a Colabora of another area", async () => {
    const { m } = await started(resp);
    for (const to of [member, loose, musicCollab])
      await expect(handOver(resp, m.meetingId, to)).rejects.toThrow(
        /Invalid recipient/,
      );
  });
  it("with the faculty off a Colabora is no longer a recipient nor can take", async () => {
    const { m } = await started(resp);
    await rpc(resp, "set_member_faculty", [
      org,
      programTeam,
      collab,
      "operate_live",
      false,
    ]);
    try {
      await expect(handOver(resp, m.meetingId, collab)).rejects.toThrow(
        /Invalid recipient/,
      );
      await expect(take(collab, m.meetingId)).rejects.toThrow(/Forbidden/);
    } finally {
      await rpc(resp, "set_member_faculty", [
        org,
        programTeam,
        collab,
        "operate_live",
        true,
      ]);
    }
  });
  it("lists Responsable and Admin, and the Colabora with the faculty only once confirmed", async () => {
    const { m } = await started(resp);
    const ids = async () =>
      (
        (await rpc(resp, "live_control_candidates", [m.meetingId])) as {
          userId: string;
        }[]
      )
        .map((r) => r.userId)
        .sort();
    // VIVO-3: quien cede (resp) no se ofrece a sí mismo.
    expect(await ids()).toEqual([admin]);
    await confirmIn(m.meetingId, collab);
    expect(await ids()).toEqual([admin, collab].sort());
  });
  it("take requires operate_live and being Programa or Admin", async () => {
    const { m } = await started(resp);
    // E15 T8: the Integrante does not take control away from someone present.
    await confirmIn(m.meetingId, collab);
    await expect(take(collab, m.meetingId)).rejects.toThrow(/Forbidden/);
    await rpc(resp, "release_live_control", [m.meetingId]);
    await take(collab, m.meetingId);
    await take(admin, m.meetingId);
    for (const who of [loose, musicCollab, member])
      await expect(take(who, m.meetingId)).rejects.toThrow(/Forbidden/);
  });
});

describe("E15 T8: facultad de vivo del Integrante de Programa", () => {
  it("an unconfirmed Integrante cannot take a free control; a confirmed one can", async () => {
    const { m } = await started(resp);
    await rpc(resp, "release_live_control", [m.meetingId]);
    await expect(take(collab, m.meetingId)).rejects.toThrow(
      /Confirmation required/,
    );
    await confirmIn(m.meetingId, collab);
    await take(collab, m.meetingId);
  });
  it("a lost control (no signal) can be taken by a confirmed Integrante", async () => {
    const { m } = await started(resp);
    await confirmIn(m.meetingId, collab);
    await db.exec(
      `update private.live_control set taken_at=taken_at-interval '45 seconds' where meeting_id='${m.meetingId}'`,
    );
    await take(collab, m.meetingId);
    expect(
      (
        (await rpc(collab, "get_live_control", [m.meetingId])) as {
          isMe: boolean;
        }
      ).isMe,
    ).toBe(true);
  });
  it("turning the faculty off while controlling removes the control and warns once", async () => {
    const { m } = await started(resp);
    await confirmIn(m.meetingId, collab);
    await handOver(resp, m.meetingId, collab);
    await rpc(resp, "set_member_faculty", [
      org,
      programTeam,
      collab,
      "operate_live",
      false,
    ]);
    try {
      const control = (await rpc(resp, "get_live_control", [m.meetingId])) as {
        hasController: boolean;
      };
      expect(control.hasController).toBe(false);
      // The old screen cannot operate any more.
      const s = await snap(resp, m.meetingId);
      await expect(go(s, "next", collab)).rejects.toThrow(/Forbidden/);
      const relay = (await rpc(collab, "get_live_relay", [m.meetingId])) as {
        controlRevoked: boolean;
      };
      expect(relay.controlRevoked).toBe(true);
      await rpc(collab, "dismiss_live_control_loss", [m.meetingId]);
      expect(
        (
          (await rpc(collab, "get_live_relay", [m.meetingId])) as {
            controlRevoked: boolean;
          }
        ).controlRevoked,
      ).toBe(false);
      const ev = await db.query<{ a: string; u: string }>(
        `select action a,previous_user_id::text u from private.live_control_events where meeting_id='${m.meetingId}' and action='revoke'`,
      );
      expect(ev.rows).toEqual([{ a: "revoke", u: collab }]);
    } finally {
      await rpc(resp, "set_member_faculty", [
        org,
        programTeam,
        collab,
        "operate_live",
        true,
      ]);
    }
  });
  it("turning the faculty off does not touch whoever else controls", async () => {
    const { m } = await started(resp);
    await rpc(resp, "set_member_faculty", [
      org,
      programTeam,
      collab,
      "operate_live",
      false,
    ]);
    try {
      expect(
        (
          (await rpc(resp, "get_live_control", [m.meetingId])) as {
            isMe: boolean;
          }
        ).isMe,
      ).toBe(true);
    } finally {
      await rpc(resp, "set_member_faculty", [
        org,
        programTeam,
        collab,
        "operate_live",
        true,
      ]);
    }
  });
  it("an unconfirmed Integrante cannot close even when the control is free", async () => {
    const { m } = await started(resp);
    const s = await snap(resp, m.meetingId);
    await rpc(resp, "release_live_control", [m.meetingId]);
    await expect(go(s, "close", collab)).rejects.toThrow(
      /Confirmation required/,
    );
  });
  it("the Integrante does not interrupt, resume, send changes nor choose the substitute", async () => {
    const { m } = await started(resp);
    await expect(
      rpc(collab, "request_live_interruption", [m.meetingId]),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      rpc(collab, "send_live_changes", [m.meetingId]),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      rpc(collab, "set_live_substitute", [m.meetingId, null]),
    ).rejects.toThrow(/Forbidden/);
  });
  it("a confirmation in another meeting does not let the Integrante start this one", async () => {
    const other = await meeting();
    await confirmIn(other.meetingId, collab);
    const m = await meeting();
    await expect(
      go(await snap(admin, m.meetingId), "start", collab),
    ).rejects.toThrow(/Confirmation required/);
  });
  it("another person's warning is not dismissed by someone else", async () => {
    const { m } = await started(resp);
    await confirmIn(m.meetingId, collab);
    await handOver(resp, m.meetingId, collab);
    await rpc(resp, "set_member_faculty", [
      org,
      programTeam,
      collab,
      "operate_live",
      false,
    ]);
    try {
      await rpc(resp, "dismiss_live_control_loss", [m.meetingId]);
      expect(
        (
          (await rpc(collab, "get_live_relay", [m.meetingId])) as {
            controlRevoked: boolean;
          }
        ).controlRevoked,
      ).toBe(true);
    } finally {
      await rpc(resp, "set_member_faculty", [
        org,
        programTeam,
        collab,
        "operate_live",
        true,
      ]);
    }
  });
});

describe("E15 T10: pérdida de confirmación", () => {
  const holder = async (meetingId: string) =>
    (
      await db.query<{ controller_user_id: string | null }>(
        `select controller_user_id from private.live_control where meeting_id='${meetingId}'`,
      )
    ).rows[0].controller_user_id;
  const revokes = async (meetingId: string) =>
    (
      await db.query<{ n: number }>(
        `select count(*)::int n from private.live_control_events where meeting_id='${meetingId}' and action='revoke'`,
      )
    ).rows[0].n;
  async function integranteControlling() {
    const { m } = await started(resp);
    await confirmIn(m.meetingId, collab);
    await handOver(resp, m.meetingId, collab);
    return m;
  }
  for (const [label, change] of [
    ["says «no puedo»", "update public.assignments set status='unavailable'"],
    ["goes back to pending", "update public.assignments set status='pending'"],
  ] as const) {
    it(`an Integrante controlling who ${label} loses the control, once, with a warning`, async () => {
      const m = await integranteControlling();
      expect(await holder(m.meetingId)).toBe(collab);
      await db.exec(`${change} where meeting_id='${m.meetingId}'`);
      expect(await holder(m.meetingId)).toBeNull();
      expect(await revokes(m.meetingId)).toBe(1);
      expect(
        (
          (await rpc(collab, "get_live_relay", [m.meetingId])) as {
            controlRevoked: boolean;
            controlRevokedReason: string;
          }
        ).controlRevokedReason,
      ).toBe("confirmation");
      // Any further change does not revoke again.
      await db.exec(`${change} where meeting_id='${m.meetingId}'`);
      expect(await revokes(m.meetingId)).toBe(1);
    });
  }
  it("the control is free afterwards: the Responsable takes it manually", async () => {
    const m = await integranteControlling();
    await db.exec(
      `update public.assignments set status='unavailable' where meeting_id='${m.meetingId}'`,
    );
    await take(resp, m.meetingId);
    expect(await holder(m.meetingId)).toBe(resp);
  });
  it("an Integrante who is still confirmed through another assignment keeps the control", async () => {
    const m = await integranteControlling();
    await confirmIn(m.meetingId, collab);
    await db.exec(
      `update public.assignments set status='unavailable' where id=(select id from public.assignments where meeting_id='${m.meetingId}' order by id limit 1)`,
    );
    expect(await holder(m.meetingId)).toBe(collab);
    expect(await revokes(m.meetingId)).toBe(0);
  });
  it("the Responsable de Programa and Admin never lose the control for this", async () => {
    const { m } = await started(resp);
    await confirmIn(m.meetingId, resp);
    await db.exec(
      `update public.assignments set status='unavailable' where meeting_id='${m.meetingId}'`,
    );
    expect(await holder(m.meetingId)).toBe(resp);
  });
  it("another meeting's change does not touch this control", async () => {
    const m = await integranteControlling();
    const other = await meeting();
    await confirmIn(other.meetingId, collab);
    await db.exec(
      `update public.assignments set status='unavailable' where meeting_id='${other.meetingId}'`,
    );
    expect(await holder(m.meetingId)).toBe(collab);
  });
});

describe("T4-c: live_can_take_control repite la regla de take_live_control", () => {
  const can = (u: string, meetingId: string) =>
    rpc(u, "live_can_take_control", [meetingId]);
  it("nadie sin facultad puede tomar, y la base lo dice antes del clic", async () => {
    const { m } = await started(resp);
    for (const who of [loose, musicCollab, member]) {
      expect(await can(who, m.meetingId), `can ${who}`).toBe(false);
      await expect(take(who, m.meetingId)).rejects.toThrow(/Forbidden/);
      await expect(take(who, m.meetingId)).rejects.toThrow(/Forbidden/);
    }
  });
  it("un Integrante sin confirmar no puede; confirmado solo si el control está en silencio", async () => {
    const { m } = await started(resp);
    expect(await can(collab, m.meetingId)).toBe(false);
    await expect(take(collab, m.meetingId)).rejects.toThrow(
      /Confirmation required/,
    );
    await confirmIn(m.meetingId, collab);
    // Confirmed, but the Responsable still holds it and is not silent.
    expect(await can(collab, m.meetingId)).toBe(false);
    await expect(take(collab, m.meetingId)).rejects.toThrow(/Forbidden/);
    await db.exec(
      `update private.live_control set taken_at=taken_at-interval '45 seconds' where meeting_id='${m.meetingId}'`,
    );
    expect(await can(collab, m.meetingId)).toBe(true);
    await take(collab, m.meetingId);
  });
  it("Administración y el Responsable pueden tomar un control activo", async () => {
    const { m } = await started(resp);
    expect(await can(admin, m.meetingId)).toBe(true);
    await take(admin, m.meetingId);
    expect(await can(resp, m.meetingId)).toBe(true);
    await take(resp, m.meetingId);
  });
  it("anon no puede ejecutarla", async () => {
    const { m } = await started(resp);
    await expect(
      rpc(null, "live_can_take_control", [m.meetingId]),
    ).rejects.toThrow();
  });
});
