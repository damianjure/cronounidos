import { describe, expect, it } from "vitest";
import {
  loadNavContext,
  meetingFocus,
  navAccessFor,
  primaryMembership,
  toNavContext,
} from "@/lib/nav-context";

const team = "6f1b8f0e-8f5e-4c63-9a3d-0a8f3f4f2a11";
describe("navAccessFor", () => {
  it("distinguishes anonymous, pending, and approved sessions", () => {
    expect(navAccessFor(false, false, false)).toBe("anonymous");
    expect(navAccessFor(true, false, true)).toBe("pending");
    expect(navAccessFor(true, true, false)).toBe("pending");
    expect(navAccessFor(true, true, true)).toBe("approved");
  });
});
describe("toNavContext", () => {
  it("maps own area rows and the special role", () => {
    expect(
      toNavContext(
        [
          {
            team_id: team,
            level: "responsible",
            teams: { name: "Multimedia", area_key: "multimedia" },
          },
        ],
        [],
        false,
        true,
      ),
    ).toEqual({
      admin: false,
      special: "consulta",
      programLevel: null,
      areas: [{ teamId: team, name: "Multimedia", level: "responsible" }],
    });
  });
  it("Pastor (pastor_access) combines with Administración: admin wins the badge, Pastor is not lost for the team level", () => {
    const rows = [
      {
        team_id: team,
        level: "responsible",
        teams: { name: "Multimedia", area_key: "multimedia" },
      },
    ];
    const both = toNavContext(rows, [{ role: "admin" }], false, true);
    expect(both).toMatchObject({ admin: true, special: "admin" });
    expect(both?.areas).toHaveLength(1);
    expect(toNavContext(rows, [], false, false)?.special).toBeNull();
  });
  it("derives the Programa level from the program team", () => {
    const ctx = toNavContext(
      [
        {
          team_id: team,
          level: "collaborator",
          teams: { name: "Programa", area_key: "program" },
        },
      ],
      [],
      false,
    );
    expect(ctx?.programLevel).toBe("collaborator");
    expect(ctx?.special).toBeNull();
    expect(ctx?.admin).toBe(false);
  });
  it("does not treat a team renamed to Programa as the program area", () => {
    const ctx = toNavContext(
      [
        {
          team_id: team,
          level: "responsible",
          teams: { name: "Programa", area_key: null },
        },
      ],
      [],
      false,
    );
    expect(ctx?.programLevel).toBeNull();
  });
  it("treats the admin permission or role as admin", () => {
    expect(toNavContext([], [], true)?.admin).toBe(true);
    expect(toNavContext([], [{ role: "admin" }], false)?.admin).toBe(true);
  });
  it("rejects retired production rows instead of silently accepting legacy access", () => {
    expect(toNavContext([], [{ role: "production" }], false)).toBeNull();
  });
  it("returns null on unexpected rows so the menu falls back", () => {
    expect(toNavContext([{ team_id: "x" }], [], false)).toBeNull();
    expect(toNavContext(null, [], false)).toBeNull();
  });
});

describe("meetingFocus", () => {
  const at = new Date("2026-11-01T13:00:00Z"); // 10:00 in Buenos Aires
  const tz = "America/Argentina/Buenos_Aires";
  const row = (id: string, date: string, status: string, timezone = tz) => ({
    id,
    date,
    status,
    timezone,
  });
  it("gives Producción/Admin today's published meeting as live", () => {
    expect(
      meetingFocus(
        [
          row(
            "11111111-1111-4111-8111-111111111111",
            "2026-11-01",
            "published",
          ),
        ],
        true,
        at,
      ),
    ).toEqual({
      live: { meetingId: "11111111-1111-4111-8111-111111111111" },
      next: null,
    });
  });
  it("uses the meeting's own timezone to decide what today is", () => {
    // 01:00 UTC on 2/11 is still 1/11 in Buenos Aires.
    const late = new Date("2026-11-02T01:00:00Z");
    expect(
      meetingFocus(
        [
          row(
            "11111111-1111-4111-8111-111111111111",
            "2026-11-01",
            "published",
          ),
        ],
        true,
        late,
      ).live,
    ).toEqual({ meetingId: "11111111-1111-4111-8111-111111111111" });
  });
  it("gives everyone today's published meeting as live, assigned or not", () => {
    const rows = [
      row("11111111-1111-4111-8111-111111111111", "2026-11-01", "published"),
    ];
    expect(meetingFocus(rows, false, at).live).toEqual({
      meetingId: "11111111-1111-4111-8111-111111111111",
    });
  });
  it("does not offer live for a meeting of another day, even to everyone", () => {
    const rows = [
      row("11111111-1111-4111-8111-111111111111", "2026-11-08", "published"),
    ];
    expect(meetingFocus(rows, false, at).live).toBeNull();
  });
  it("never treats a draft as live, and offers the next meeting to producers", () => {
    const rows = [
      row("33333333-3333-4333-8333-333333333333", "2026-11-01", "draft"),
      row("44444444-4444-4444-8444-444444444444", "2026-11-08", "published"),
    ];
    expect(meetingFocus(rows, true, at)).toEqual({
      live: null,
      next: {
        meetingId: "33333333-3333-4333-8333-333333333333",
        published: false,
      },
    });
    expect(meetingFocus(rows, false, at)).toEqual({
      live: null,
      next: null,
    });
  });
  it("skips past meetings and cancelled ones for Próxima", () => {
    const rows = [
      row("55555555-5555-4555-8555-555555555555", "2026-10-25", "published"),
      row("66666666-6666-4666-8666-666666666666", "2026-11-05", "cancelled"),
      row("44444444-4444-4444-8444-444444444444", "2026-11-08", "published"),
    ];
    expect(meetingFocus(rows, true, at).next).toEqual({
      meetingId: "44444444-4444-4444-8444-444444444444",
      published: true,
    });
  });
});

describe("loadNavContext", () => {
  const me = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const org = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const other = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  // An admin can read everyone's role rows under RLS; the menu must only use
  // the caller's own.
  const tables: Record<string, Record<string, unknown>[]> = {
    profiles: [{ user_id: me, org_id: org }],
    area_roles: [
      {
        user_id: other,
        org_id: org,
        team_id: other,
        level: "responsible",
        teams: { name: "Sonido" },
      },
    ],
    special_roles: [{ user_id: other, org_id: org, role: "production" }],
    meeting_list: [],
  };
  const fakeClient = () => {
    const query = (rows: Record<string, unknown>[]) => {
      let current = rows;
      const q = {
        select: () => q,
        eq: (col: string, value: unknown) => {
          current = current.filter((r) => r[col] === value);
          return q;
        },
        gte: () => q,
        in: () => q,
        order: () => q,
        limit: () => q,
        maybeSingle: () =>
          Promise.resolve({ data: current[0] ?? null, error: null }),
        then: (resolve: (v: unknown) => unknown) =>
          resolve({ data: current, error: null }),
      };
      return q;
    };
    return {
      auth: {
        getUser: () =>
          Promise.resolve({ data: { user: { id: me } }, error: null }),
      },
      from: (table: string) => query(tables[table] ?? []),
      rpc: (name: string) =>
        Promise.resolve({
          data: name === "has_permission" ? true : [],
          error: null,
        }),
    } as unknown as Parameters<typeof loadNavContext>[0];
  };
  it("ignores other people's roles and detects admin without an org id", async () => {
    const ctx = await loadNavContext(fakeClient());
    expect(ctx).toMatchObject({
      admin: true,
      special: null,
      programLevel: null,
      areas: [],
    });
  });
  it("picks the approved membership with the lowest org id, like the server", async () => {
    const rows = [
      {
        user_id: me,
        org_id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
        status: "approved",
      },
      {
        user_id: me,
        org_id: "11111111-1111-4111-8111-111111111111",
        status: "approved",
      },
      {
        user_id: me,
        org_id: "00000000-0000-4000-8000-000000000001",
        status: "pending",
      },
      {
        user_id: other,
        org_id: "00000000-0000-4000-8000-000000000002",
        status: "approved",
      },
    ];
    const calls: string[] = [];
    const q = (current: typeof rows) => {
      const b = {
        select: () => b,
        eq: (col: string, value: unknown) =>
          q(
            current.filter(
              (r) => r[col as keyof (typeof rows)[number]] === value,
            ),
          ),
        order: (col: string) => {
          calls.push(`order:${col}`);
          return q(
            [...current].sort((a, z) => a.org_id.localeCompare(z.org_id)),
          );
        },
        limit: (n: number) => q(current.slice(0, n)),
        maybeSingle: () =>
          Promise.resolve({ data: current[0] ?? null, error: null }),
      };
      return b;
    };
    const client = { from: () => q(rows) } as unknown as Parameters<
      typeof primaryMembership
    >[0];
    const result = await primaryMembership(client, me);
    expect(result.data?.org_id).toBe("11111111-1111-4111-8111-111111111111");
    expect(calls).toEqual(["order:org_id"]);
  });
  it("finds the org from an approved membership when the profile has none", async () => {
    const saved = tables.profiles;
    tables.profiles = [{ user_id: me, org_id: null }];
    tables.memberships = [{ user_id: me, org_id: org, status: "approved" }];
    try {
      const ctx = await loadNavContext(fakeClient());
      expect(ctx).toMatchObject({ admin: true });
    } finally {
      tables.profiles = saved;
      delete tables.memberships;
    }
  });
});
