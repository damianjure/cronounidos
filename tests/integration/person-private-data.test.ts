import { beforeAll, afterAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

// Slice 8 (S10): birthday and internal note live in their own tables; Admin,
// the Responsable de Programa and the Responsable of the person's team read
// them (and contacts). Everyone else, including a Colabora with faculties, no.
const id = (n: number) =>
  `96000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100);
const [
  admin,
  programResp,
  programCollab,
  musicResp,
  soundResp,
  collabOn,
  viewer,
  member,
  consulta,
  looseAssign,
  looseContacts,
] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const [pMusic, pSound, pNoTeam] = [id(201), id(202), id(203)];
const NAMES = [
  "admin",
  "programResp",
  "programCollab",
  "musicResp",
  "soundResp",
  "collabOn",
  "viewer",
  "member",
  "consulta",
];

describe("birthday, note and contacts of a person (S10)", () => {
  let db: PGlite;
  let program = "",
    music = "",
    sound = "";
  async function as(user: number | null, sql: string, params: unknown[] = []) {
    await db.exec(
      `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ? id(user) : ""}',false)`,
    );
    try {
      return await db.query<Record<string, unknown>>(sql, params);
    } finally {
      await db.exec(
        "reset role;select set_config('request.jwt.claim.sub','',false)",
      );
    }
  }
  const save = (
    user: number,
    areas: unknown[],
    special: string | null = null,
  ) =>
    as(
      admin,
      `select public.save_member_access('${org}','${id(user)}',null,$1,$2::jsonb)`,
      [special, JSON.stringify(areas)],
    );
  const contactsSeen = async (user: number | null) =>
    (
      await as(user, "select person_id from public.person_contacts order by 1")
    ).rows.map((r) => r.person_id);
  const birthdaysSeen = async (user: number | null) =>
    (
      await as(user, "select person_id from public.person_birthdays order by 1")
    ).rows.map((r) => r.person_id);
  const notesSeen = async (user: number | null) =>
    (
      await as(user, "select person_id from public.person_notes order by 1")
    ).rows.map((r) => r.person_id);
  // Each save starts from what is stored, like a form that was just opened.
  const setBirthday = async (
    user: number,
    person: string,
    d: number | null,
    m: number | null,
    y: number | null,
  ) => {
    const now = (
      await db.query<{ day: number; month: number; year: number | null }>(
        "select day,month,year from public.person_birthdays where person_id=$1",
        [person],
      )
    ).rows[0];
    return as(
      user,
      "select public.set_person_birthday_guarded($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        org,
        person,
        d,
        m,
        y,
        now?.day ?? null,
        now?.month ?? null,
        now?.year ?? null,
      ],
    );
  };
  const setNote = async (user: number, person: string, note: string | null) => {
    const now = (
      await db.query<{ note: string }>(
        "select note from public.person_notes where person_id=$1",
        [person],
      )
    ).rows[0];
    return as(user, "select public.set_person_note_guarded($1,$2,$3,$4)", [
      org,
      person,
      note,
      now?.note ?? null,
    ]);
  };

  beforeAll(async () => {
    db = await migratedDb(
      `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
    );
    const users = Array.from({ length: 11 }, (_, i) => i + 1);
    await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','person-private');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")};
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(admin)}','administer',null),('${org}','${id(looseAssign)}','assign',null),('${org}','${id(looseAssign)}','read_people',null),('${org}','${id(looseContacts)}','manage_contacts',null);
 select private.ensure_base_teams('${org}');`);
    const team = async (key: string) =>
      (
        await db.query<{ id: string }>(
          `select id from public.teams where org_id='${org}' and area_key='${key}'`,
        )
      ).rows[0].id;
    [program, music, sound] = [
      await team("program"),
      await team("music"),
      await team("sound"),
    ];
    await save(programResp, [{ team: program, level: "responsible" }]);
    await save(programCollab, [{ team: program, level: "collaborator" }]);
    await save(musicResp, [{ team: music, level: "responsible" }]);
    await save(soundResp, [{ team: sound, level: "responsible" }]);
    await save(collabOn, [{ team: music, level: "collaborator" }]);
    await save(viewer, []);
    await save(consulta, [], "consulta");
    await as(
      musicResp,
      "select public.set_member_faculty($1,$2,$3,'assign',true)",
      [org, music, id(collabOn)],
    );
    await db.exec(`insert into public.people(id,org_id,first_name,last_name) values
 ('${pMusic}','${org}','Persona','Música'),('${pSound}','${org}','Persona','Sonido'),('${pNoTeam}','${org}','Persona','SinEquipo');
 insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${music}','${pMusic}'),('${org}','${sound}','${pSound}');
 insert into public.person_contacts(org_id,person_id,email) values('${org}','${pMusic}','m@example.invalid'),('${org}','${pSound}','s@example.invalid'),('${org}','${pNoTeam}','n@example.invalid');`);
  });
  afterAll(async () => await db.close());

  describe("contacts keep the S10 audience (person_contacts)", () => {
    it("Admin and Responsable de Programa see every contact", async () => {
      for (const u of [admin, programResp])
        expect(await contactsSeen(u)).toEqual([pMusic, pSound, pNoTeam]);
    });
    it("a Responsable sees only his team's people, never other teams or people without team", async () => {
      expect(await contactsSeen(musicResp)).toEqual([pMusic]);
      expect(await contactsSeen(soundResp)).toEqual([pSound]);
    });
    it("a Colabora with the «puede asignar» faculty sees no contact", async () => {
      expect(await contactsSeen(collabOn)).toEqual([]);
    });
    it("Colabora de Programa, Solo ve, a plain member, Consulta and anon see none", async () => {
      for (const u of [programCollab, viewer, member, consulta])
        expect(await contactsSeen(u), NAMES[u - 1]).toEqual([]);
      await expect(contactsSeen(null)).rejects.toThrow(/permission denied/);
    });
    it("a loose manage_contacts holder still writes contacts (unchanged)", async () => {
      await db.exec(
        `insert into public.people(id,org_id,first_name,last_name) values('${id(204)}','${org}','Otra','Persona') on conflict do nothing`,
      );
      await as(
        looseContacts,
        "insert into public.person_contacts(org_id,person_id,email) values($1,$2,'o@example.invalid')",
        [org, id(204)],
      );
      expect(await contactsSeen(admin)).toContain(id(204));
    });
  });

  describe("birthday and note tables", () => {
    it("have RLS on and no access for anon or direct writes", async () => {
      const r = await db.query<{ relname: string; relrowsecurity: boolean }>(
        "select relname, relrowsecurity from pg_class where relname in ('person_birthdays','person_notes') order by 1",
      );
      expect(r.rows).toEqual([
        { relname: "person_birthdays", relrowsecurity: true },
        { relname: "person_notes", relrowsecurity: true },
      ]);
      await expect(
        as(null, "select * from public.person_birthdays"),
      ).rejects.toThrow(/permission denied/);
      await expect(
        as(null, "select * from public.person_notes"),
      ).rejects.toThrow(/permission denied/);
      await expect(
        as(
          admin,
          "insert into public.person_birthdays(org_id,person_id,day,month) values($1,$2,1,1)",
          [org, pMusic],
        ),
      ).rejects.toThrow(/permission denied|row-level security/);
      await expect(
        as(
          admin,
          "insert into public.person_notes(org_id,person_id,note) values($1,$2,'x')",
          [org, pMusic],
        ),
      ).rejects.toThrow(/permission denied|row-level security/);
    });

    it("saves a birthday without year and with year, as Admin", async () => {
      await setBirthday(admin, pMusic, 15, 3, null);
      await setBirthday(admin, pSound, 29, 2, 2000);
      const r = await as(
        admin,
        "select person_id, day, month, year from public.person_birthdays order by day",
      );
      expect(r.rows).toEqual([
        { person_id: pMusic, day: 15, month: 3, year: null },
        { person_id: pSound, day: 29, month: 2, year: 2000 },
      ]);
    });
    it("updates in place and clears with null", async () => {
      await setBirthday(admin, pMusic, 16, 3, 1990);
      expect(
        (
          await as(
            admin,
            "select day,year from public.person_birthdays where person_id=$1",
            [pMusic],
          )
        ).rows,
      ).toEqual([{ day: 16, year: 1990 }]);
      await setBirthday(admin, pMusic, null, null, null);
      expect(await birthdaysSeen(admin)).toEqual([pSound]);
      await setBirthday(admin, pMusic, 15, 3, null);
    });
    it("rejects impossible dates", async () => {
      for (const [d, m, y] of [
        [31, 2, null],
        [30, 2, 2000],
        [29, 2, 2001],
        [31, 4, null],
        [1, 13, null],
        [0, 1, null],
        [1, 0, null],
        [1, 1, 1800],
      ] as const)
        await expect(
          setBirthday(admin, pMusic, d, m, y),
          `${d}/${m}/${y}`,
        ).rejects.toThrow(/Invalid birthday/);
      await expect(setBirthday(admin, pMusic, 5, null, null)).rejects.toThrow(
        /Invalid birthday/,
      );
    });
    it("saves, trims and clears a note, and rejects 281 characters", async () => {
      await setNote(admin, pMusic, "  Prefiere ensayar de tarde.  ");
      expect(
        (
          await as(
            admin,
            "select note from public.person_notes where person_id=$1",
            [pMusic],
          )
        ).rows,
      ).toEqual([{ note: "Prefiere ensayar de tarde." }]);
      await setNote(admin, pMusic, "x".repeat(280));
      await expect(setNote(admin, pMusic, "x".repeat(281))).rejects.toThrow(
        /Invalid note/,
      );
      await expect(
        setNote(admin, pMusic, `  ${"x".repeat(281)}`),
      ).rejects.toThrow(/Invalid note/);
      await setNote(admin, pMusic, "   ");
      expect(await notesSeen(admin)).toEqual([]);
      await setNote(admin, pMusic, "Nota de prueba.");
    });

    it("lets Admin, Responsable de Programa and the person's Responsable read both", async () => {
      await setNote(admin, pSound, "Nota sonido.");
      expect(await birthdaysSeen(admin)).toEqual([pMusic, pSound]);
      expect(await birthdaysSeen(programResp)).toEqual([pMusic, pSound]);
      expect(await notesSeen(programResp)).toEqual([pMusic, pSound]);
      expect(await birthdaysSeen(musicResp)).toEqual([pMusic]);
      expect(await notesSeen(soundResp)).toEqual([pSound]);
    });
    it("hides both from Colabora with faculties, Colabora de Programa, Solo ve, member, Consulta and anon", async () => {
      for (const u of [
        collabOn,
        programCollab,
        viewer,
        member,
        consulta,
        looseAssign,
        looseContacts,
      ]) {
        expect(await birthdaysSeen(u), `${u} birthdays`).toEqual([]);
        expect(await notesSeen(u), `${u} notes`).toEqual([]);
      }
    });
    it("only people who can see a person may write their data", async () => {
      await setBirthday(musicResp, pMusic, 20, 5, null);
      await setNote(musicResp, pMusic, "Editada por su Responsable.");
      await setNote(programResp, pNoTeam, "Sin equipo, escribe Programa.");
      for (const u of [
        soundResp,
        collabOn,
        programCollab,
        viewer,
        member,
        consulta,
        looseAssign,
      ])
        await expect(
          setBirthday(u, pMusic, 1, 1, null),
          `${u}`,
        ).rejects.toThrow(/Forbidden/);
      await expect(
        setNote(musicResp, pNoTeam, "No es de su equipo"),
      ).rejects.toThrow(/Forbidden/);
      await expect(
        setNote(musicResp, pSound, "No es de su equipo"),
      ).rejects.toThrow(/Forbidden/);
      await expect(setNote(collabOn, pMusic, "x")).rejects.toThrow(/Forbidden/);
    });
    it("a person without team is visible only to Admin and Responsable de Programa", async () => {
      expect(await notesSeen(programResp)).toContain(pNoTeam);
      expect(await notesSeen(admin)).toContain(pNoTeam);
      expect(await notesSeen(musicResp)).not.toContain(pNoTeam);
      expect(await notesSeen(soundResp)).not.toContain(pNoTeam);
    });
    it("a Responsable loses sight of a person removed from the team", async () => {
      await db.exec(
        `delete from public.team_memberships where person_id='${pMusic}'`,
      );
      expect(await notesSeen(musicResp)).toEqual([]);
      await db.exec(
        `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${music}','${pMusic}')`,
      );
      expect(await notesSeen(musicResp)).toEqual([pMusic]);
    });
  });

  describe("create_directory_person", () => {
    const create = (user: number, payload: Record<string, unknown>) =>
      as(user, "select public.create_directory_person($1,$2,$3::jsonb) id", [
        org,
        crypto.randomUUID(),
        JSON.stringify({
          firstName: "Nueva",
          lastName: "Persona",
          active: true,
          teams: [],
          ...payload,
        }),
      ]);
    it("stores birthday and note given at creation, as Responsable de Programa", async () => {
      const r = await create(programResp, {
        birthday: { day: 2, month: 7 },
        note: " Hola ",
      });
      const p = r.rows[0].id as string;
      expect(
        (
          await as(
            admin,
            "select day,month,year from public.person_birthdays where person_id=$1",
            [p],
          )
        ).rows,
      ).toEqual([{ day: 2, month: 7, year: null }]);
      expect(
        (
          await as(
            admin,
            "select note from public.person_notes where person_id=$1",
            [p],
          )
        ).rows,
      ).toEqual([{ note: "Hola" }]);
    });
    it("rejects bad values and keeps working without them", async () => {
      await expect(
        create(admin, { birthday: { day: 31, month: 2 } }),
      ).rejects.toThrow(/Invalid birthday/);
      await expect(create(admin, { note: "x".repeat(281) })).rejects.toThrow(
        /Invalid note/,
      );
      await expect(create(admin, {})).resolves.toBeTruthy();
      await expect(
        create(admin, { birthday: null, note: null }),
      ).resolves.toBeTruthy();
    });
    it("an assign holder who cannot see the person cannot set private data, but can still create", async () => {
      await expect(create(looseAssign, { note: "privada" })).rejects.toThrow(
        /Forbidden private data/,
      );
      await expect(
        create(looseAssign, { birthday: { day: 1, month: 1 } }),
      ).rejects.toThrow(/Forbidden private data/);
      await expect(create(looseAssign, {})).resolves.toBeTruthy();
    });
    it("a team chosen at creation makes that Responsable able to see the new person", async () => {
      const r = await create(admin, {
        teams: [{ teamId: music, roleIds: [] }],
        note: "Con equipo",
      });
      const p = r.rows[0].id as string;
      expect(await notesSeen(musicResp)).toContain(p);
      expect(await notesSeen(soundResp)).not.toContain(p);
    });
  });

  describe("no public surface reads these tables", () => {
    it("only the private writers and the ficha's reader mention them", async () => {
      const r = await db.query<{ proname: string; prosecdef: boolean }>(
        `select proname, prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace
         where n.nspname in ('public','private') and (prosrc ilike '%person_birthdays%' or prosrc ilike '%person_notes%') order by 1`,
      );
      expect(r.rows.map((x) => x.proname)).toEqual([
        "person_private_sheet",
        "save_person_birthday",
        "save_person_birthday_guarded",
        "save_person_note",
        "save_person_note_guarded",
      ]);
      // The reader runs as the caller: RLS decides which rows it finds.
      expect(r.rows[0].prosecdef).toBe(false);
    });
    it("no view mentions them and anon has no grant", async () => {
      const v = await db.query(
        `select 1 from pg_views where definition ilike '%person_birthdays%' or definition ilike '%person_notes%'`,
      );
      expect(v.rows).toEqual([]);
      const g = await db.query(
        `select 1 from information_schema.role_table_grants where table_name in ('person_birthdays','person_notes') and grantee in ('anon','PUBLIC')`,
      );
      expect(g.rows).toEqual([]);
    });
  });
});
