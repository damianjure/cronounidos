import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// Ficha de persona (decisión del 29/12/2026): nota interna, cumpleaños y estado
// de la invitación para la audiencia del 03/11/2026 (Admin, Coordinador y
// Responsable de su equipo). Datos ficticios sobre PGlite.
type DayParts = { day: number; month: number; year: number | null };
type Sheet = {
  own: boolean;
  note: string | null;
  birthday: DayParts | null;
  accountBirthday: DayParts | null;
  invitation: {
    account: boolean;
    request: {
      status: string;
      sentAt: string | null;
      expiresAt: string | null;
      manage: string | null;
    } | null;
    link: { createdAt: string; expiresAt: string } | null;
  };
};
let w: World;
const [ana, noTeam, foreigner, leader, chief, peer] = [
  601, 602, 603, 604, 605, 606,
].map(id);
const AUDIENCE = {
  Admin: U.admin,
  Coordinador: U.programResp,
  "Responsable de su equipo": U.musicResp,
};
const OUTSIDE = {
  "Integrante de Coordinación": U.programCollab,
  "Integrante de su equipo": U.musicCollab,
  "Responsable de otro equipo": U.soundResp,
  Pastor: U.pastor,
  "Integrante común": U.plain,
  "Admin de otra iglesia": U.foreignAdmin,
  "Responsable de otra iglesia": U.foreignResp,
};
const roles = (who: Record<string, number>) => Object.entries(who);

const sheet = async (by: number | null, person = ana, inOrg = org) =>
  (
    await w.as<{ r: Sheet | null }>(
      by,
      `select public.person_private_sheet('${inOrg}','${person}') r`,
    )
  ).rows[0].r;
const outcome = (by: number | null, sql: string) =>
  w.as(by, sql).then(
    () => "ALLOWED",
    (e: Error & { code?: string }) => `${e.code} ${e.message}`,
  );
const text = (value: string | null) =>
  value === null
    ? "null"
    : `E'${value.replaceAll("\r", "\\r").replaceAll("\n", "\\n")}'`;
const saveNote = (
  by: number | null,
  note: string | null,
  expected: string | null,
  person = ana,
  inOrg = org,
) =>
  outcome(
    by,
    `select public.set_person_note_guarded('${inOrg}','${person}',${text(note)},${text(expected)})`,
  );
type Day = [number, number, number | null] | null;
const parts = (d: Day) => (d ?? [null, null, null]).map(String).join(",");
const saveBirthday = (
  by: number | null,
  next: Day,
  expected: Day,
  person = ana,
  inOrg = org,
) =>
  outcome(
    by,
    `select public.set_person_birthday_guarded('${inOrg}','${person}',${parts(next)},${parts(expected)})`,
  );
const storedNote = async (person = ana) =>
  (
    await w.db.query<{ note: string }>(
      `select note from public.person_notes where person_id='${person}'`,
    )
  ).rows[0]?.note ?? null;
const storedBirthday = async (person = ana) =>
  (
    await w.db.query(
      `select day,month,year from public.person_birthdays where person_id='${person}'`,
    )
  ).rows[0] ?? null;
const link = (user: number, person: string) =>
  w.db.exec(
    `update public.profiles set person_id='${person}',org_id='${org}' where user_id='${id(user)}'`,
  );
const unlink = (user: number) =>
  w.db.exec(
    `update public.profiles set person_id=null,birth_date=null where user_id='${id(user)}'`,
  );

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.programCollab, null, [
    { team: t.program, level: "collaborator" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
  await w.save(U.pastor, "consulta");
  await w.db.exec(`
insert into public.people(id,org_id,first_name,last_name) values
 ('${ana}','${org}','Ana','Ficticia'),('${noTeam}','${org}','Sin','Equipo'),
 ('${leader}','${org}','Líder','Ficticio'),('${chief}','${org}','Admin','Ficticio'),
 ('${peer}','${org}','Par','Ficticio'),
 ('${foreigner}','${otherOrg}','Otra','Iglesia');
insert into public.team_memberships(org_id,team_id,person_id) values
 ('${org}','${t.music}','${ana}'),('${org}','${t.music}','${leader}');`);
}, 120_000);
afterAll(async () => await w?.db.close());

describe("quién lee la ficha privada", () => {
  it("la audiencia lee la nota y el cumpleaños; «no hay» es un objeto vacío, no null", async () => {
    for (const [name, user] of roles(AUDIENCE))
      expect(await sheet(user), name).toMatchObject({
        own: false,
        note: null,
        birthday: null,
        accountBirthday: null,
      });
    expect(await saveNote(U.admin, "Ensaya de tarde.", null)).toBe("ALLOWED");
    expect(await saveBirthday(U.admin, [14, 3, null], null)).toBe("ALLOWED");
    for (const [name, user] of roles(AUDIENCE))
      expect(await sheet(user), name).toMatchObject({
        note: "Ensaya de tarde.",
        birthday: { day: 14, month: 3, year: null },
      });
  });
  it("nadie más: ni otros roles ni otra iglesia, tampoco leyendo las tablas", async () => {
    for (const [name, user] of roles(OUTSIDE)) {
      expect(await sheet(user), name).toBeNull();
      for (const table of ["person_notes", "person_birthdays"])
        expect(
          (await w.as(user, `select 1 from public.${table}`)).rows,
          `${name} · ${table}`,
        ).toEqual([]);
    }
  });
  it("sin sesión no se ejecuta ninguna de las tres", async () => {
    await expect(sheet(null)).rejects.toThrow(/permission denied/);
    expect(await saveNote(null, "x", null)).toMatch(/permission denied/);
    expect(await saveBirthday(null, [1, 1, null], null)).toMatch(
      /permission denied/,
    );
  });
  it("una persona sin equipo: Admin y Coordinador sí, un Responsable no", async () => {
    expect(await sheet(U.admin, noTeam)).not.toBeNull();
    expect(await sheet(U.programResp, noTeam)).not.toBeNull();
    expect(await sheet(U.musicResp, noTeam)).toBeNull();
  });
  it("cruzar la iglesia y la persona no abre nada", async () => {
    expect(await sheet(U.admin, foreigner, otherOrg)).toBeNull();
    // Su propia iglesia con el id de una persona ajena: nada de esa persona.
    expect(await sheet(U.foreignAdmin, ana, otherOrg)).toMatchObject({
      note: null,
      birthday: null,
      accountBirthday: null,
      invitation: { account: false, request: null, link: null },
    });
  });
});

describe("quién corrige", () => {
  it("la audiencia", async () => {
    let note = await storedNote();
    for (const [name, user] of roles(AUDIENCE)) {
      expect(await saveNote(user, `De ${user}`, note), name).toBe("ALLOWED");
      note = await storedNote();
      expect(note, name).toBe(`De ${user}`);
      expect(await saveBirthday(user, [14, 3, null], [14, 3, null]), name).toBe(
        "ALLOWED",
      );
    }
  });
  it("nadie más, tampoco con las funciones privadas ni desde otra iglesia", async () => {
    const [note, day] = [await storedNote(), await storedBirthday()];
    for (const [name, user] of roles(OUTSIDE)) {
      for (const said of [
        await saveNote(user, "Pisada", note),
        await saveBirthday(user, [1, 1, null], [14, 3, null]),
        await outcome(
          user,
          `select private.save_person_note('${org}','${ana}','Pisada')`,
        ),
        await outcome(
          user,
          `select private.save_person_birthday('${org}','${ana}',1,1,null)`,
        ),
      ])
        expect(said, name).toMatch(/^42501 Forbidden/);
    }
    expect(await storedNote()).toBe(note);
    expect(await storedBirthday()).toEqual(day);
  });
  it("las funciones de antes, que guardaban sin comparar, ya no las ejecuta nadie", async () => {
    const [note, day] = [await storedNote(), await storedBirthday()];
    for (const [name, user] of roles({ ...AUDIENCE, ...OUTSIDE }))
      for (const call of [
        `set_person_note('${org}','${ana}','Pisada')`,
        `set_person_birthday('${org}','${ana}',1,1,null)`,
      ])
        expect(await outcome(user, `select public.${call}`), name).toMatch(
          /^42501 permission denied for function/,
        );
    expect(await storedNote()).toBe(note);
    expect(await storedBirthday()).toEqual(day);
  });
});

describe("perder el acceso corta la lectura y el guardado", () => {
  const NOTE = "Antes del corte";
  const DAY: Day = [14, 3, null];
  const open = async (user: number, name: string) => {
    expect(await sheet(user), name).toMatchObject({
      note: NOTE,
      birthday: { day: 14, month: 3 },
    });
    expect(await saveNote(user, NOTE, NOTE), name).toBe("ALLOWED");
    expect(await saveBirthday(user, DAY, DAY), name).toBe("ALLOWED");
  };
  const closed = async (user: number, name: string) => {
    expect(await sheet(user), name).toBeNull();
    for (const table of ["person_notes", "person_birthdays"])
      expect(
        (await w.as(user, `select 1 from public.${table}`)).rows,
        `${name} · ${table}`,
      ).toEqual([]);
    expect(await saveNote(user, "Pisada", NOTE), name).toMatch(
      /^42501 Forbidden/,
    );
    expect(await saveBirthday(user, [1, 1, null], DAY), name).toMatch(
      /^42501 Forbidden/,
    );
    expect(await storedNote(), name).toBe(NOTE);
    expect(await storedBirthday(), name).toMatchObject({ day: 14, month: 3 });
  };
  beforeAll(async () => {
    await saveNote(U.admin, NOTE, await storedNote());
  });
  it("una cuenta suspendida, en los tres roles", async () => {
    const status = (user: number, to: string) =>
      w.db.exec(
        `update public.memberships set status='${to}' where org_id='${org}' and user_id='${id(user)}'`,
      );
    for (const [name, user] of roles(AUDIENCE)) {
      await open(user, name);
      await status(user, "suspended");
      await closed(user, `${name} suspendido`);
      await status(user, "approved");
      await open(user, `${name} reactivado`);
    }
  });
  it.each([
    ["el equipo de la persona", "music", U.musicResp, U.programResp],
    ["Programa", "program", U.programResp, U.musicResp],
  ])("%s inactivo", async (name, team, loses, keeps) => {
    const active = (on: boolean) =>
      w.db.exec(
        `update public.teams set active=${on} where id='${w.teams[team]}'`,
      );
    await open(loses, name);
    await active(false);
    await closed(loses, name);
    for (const user of [U.admin, keeps]) await open(user, `${name}: ${user}`);
    await active(true);
    await open(loses, name);
  });
});

describe("otro Responsable del mismo equipo", () => {
  it("que está en la lista solo por su rol: su par no lee ni guarda nada de él", async () => {
    await link(U.viewer, peer);
    await w.save(U.viewer, null, [
      { team: w.teams.music, level: "responsible" },
    ]);
    const row = await w.db.query(
      `select by_lead_role from public.team_memberships where team_id='${w.teams.music}' and person_id='${peer}'`,
    );
    expect(row.rows).toEqual([{ by_lead_role: true }]);
    expect(await saveNote(U.admin, "Sobre el par", null, peer)).toBe("ALLOWED");
    expect(await sheet(U.musicResp, peer)).toBeNull();
    expect(
      (
        await w.as(
          U.musicResp,
          `select note from public.person_notes where person_id='${peer}'`,
        )
      ).rows,
    ).toEqual([]);
    expect(await saveNote(U.musicResp, "", "Sobre el par", peer)).toMatch(
      /^42501 Forbidden/,
    );
    expect(await saveBirthday(U.musicResp, [1, 1, null], null, peer)).toMatch(
      /^42501 Forbidden/,
    );
    // Control: es la marca lo que lo deja afuera, no otra cosa.
    await w.db.exec(
      `update public.team_memberships set by_lead_role=false where person_id='${peer}'`,
    );
    expect((await sheet(U.musicResp, peer))?.note).toBe("Sobre el par");
  });
});

describe("lo que cambió otra persona no se pisa", () => {
  it("la nota: quien abrió antes recibe el aviso y no la borra ni la reemplaza", async () => {
    await w.db.exec(`delete from public.person_notes`);
    expect(await saveNote(U.admin, "Primera", null)).toBe("ALLOWED");
    // El Responsable abrió la ficha cuando todavía no había nota.
    for (const mine of ["Mía", "", null])
      expect(await saveNote(U.musicResp, mine, "")).toMatch(
        /^CU529 Person data changed/,
      );
    expect(await storedNote()).toBe("Primera");
    expect(await saveNote(U.musicResp, "Mía", "Primera")).toBe("ALLOWED");
    expect(await saveNote(U.admin, "", "Primera")).toMatch(/^CU529/);
    expect(await saveNote(U.admin, "", "Mía")).toBe("ALLOWED");
    expect(await storedNote()).toBeNull();
  });
  it("un salto de línea guardado como lo manda un formulario no se toma por un cambio", async () => {
    await w.db.exec(
      `insert into public.person_notes(org_id,person_id,note) values('${org}','${ana}',E'uno\\r\\ndos')`,
    );
    expect(await saveNote(U.admin, "tres", "uno\ndos")).toBe("ALLOWED");
  });
  it("un \\r suelto tampoco, y lo que se guarda queda con saltos simples", async () => {
    await w.db.exec(`update public.person_notes set note=E'uno\\rdos'`);
    expect(await saveNote(U.admin, "a\rb\r\nc\nd", "uno\ndos")).toBe("ALLOWED");
    expect(await storedNote()).toBe("a\nb\nc\nd");
    // Un cambio de verdad sigue avisando.
    expect(await saveNote(U.admin, "x", "a\nb\nc")).toMatch(/^CU529/);
    expect(await saveNote(U.admin, "tres", "a\rb\rc\rd")).toBe("ALLOWED");
  });
  it("el cumpleaños, también si solo cambió el año", async () => {
    await w.db.exec(`delete from public.person_birthdays`);
    expect(await saveBirthday(U.admin, [14, 3, 1990], null)).toBe("ALLOWED");
    expect(
      await saveBirthday(U.musicResp, [15, 3, null], [14, 3, null]),
    ).toMatch(/^CU529/);
    expect(await saveBirthday(U.musicResp, null, null)).toMatch(/^CU529/);
    expect(await storedBirthday()).toEqual({ day: 14, month: 3, year: 1990 });
    expect(await saveBirthday(U.musicResp, null, [14, 3, 1990])).toBe(
      "ALLOWED",
    );
    expect(await storedBirthday()).toBeNull();
  });
});

describe("un solo cumpleaños", () => {
  beforeAll(async () => {
    await w.db.exec(`delete from public.person_birthdays`);
    await saveBirthday(U.admin, [14, 3, null], null);
    await link(U.plain, ana);
  });
  afterAll(() => unlink(U.plain));
  it("con cuenta pero sin cargar el suyo, vale y se edita el de la ficha", async () => {
    expect(await sheet(U.programResp)).toMatchObject({
      birthday: { day: 14 },
      accountBirthday: null,
      invitation: { account: true },
    });
    expect(
      await saveBirthday(U.programResp, [15, 3, null], [14, 3, null]),
    ).toBe("ALLOWED");
  });
  it("el que cargó la persona lo ve la misma audiencia y nadie lo pisa desde la ficha", async () => {
    await w.db.exec(
      `update public.profiles set birth_date='1990-12-01' where user_id='${id(U.plain)}'`,
    );
    for (const [name, user] of roles(AUDIENCE)) {
      expect((await sheet(user))?.accountBirthday, name).toMatchObject({
        day: 1,
        month: 12,
      });
      for (const next of [[1, 1, null], null] as Day[])
        expect(await saveBirthday(user, next, [15, 3, null]), name).toMatch(
          /^CU530 Birthday set by the account/,
        );
      expect(
        await outcome(
          user,
          `select private.save_person_birthday('${org}','${ana}',1,1,null)`,
        ),
        name,
      ).toMatch(/^CU530/);
    }
    expect(await storedBirthday()).toMatchObject({ day: 15, month: 3 });
  });
  it("el año de la cuenta lo recibe solo Admin: Coordinador y Responsable, día y mes", async () => {
    const direct = async (user: number) =>
      (
        await w.as<{ d: DayParts | null }>(
          user,
          `select private.account_birthday('${org}','${ana}') d`,
        )
      ).rows[0].d;
    const full = { day: 1, month: 12, year: 1990 };
    expect((await sheet(U.admin))?.accountBirthday).toEqual(full);
    expect(await direct(U.admin)).toEqual(full);
    for (const user of [U.programResp, U.musicResp]) {
      const answer = await sheet(user);
      expect(answer?.accountBirthday, `${user}`).toEqual({
        day: 1,
        month: 12,
        year: null,
      });
      expect(JSON.stringify(answer), `${user}`).not.toContain("1990");
      expect(await direct(user), `${user}`).toEqual({
        day: 1,
        month: 12,
        year: null,
      });
      // Acertar o errar el año al guardar responde lo mismo, sin la fecha.
      const said = new Set<string>();
      for (const year of [1990, 1991, null])
        for (const opened of [
          [15, 3, null],
          [1, 12, year],
        ] as Day[])
          said.add(
            `${opened?.[0]}: ${await saveBirthday(user, [1, 12, year], opened)}`,
          );
      expect([...said].sort(), `${user}`).toEqual([
        "15: CU530 Birthday set by the account",
        "1: CU529 Person data changed",
      ]);
    }
  });
  it("cada quien sí recibe el año del suyo en su propia ficha", async () => {
    await link(U.musicResp, leader);
    await w.db.exec(
      `update public.profiles set birth_date='1979-07-09' where user_id='${id(U.musicResp)}'`,
    );
    const [mine, coordinator] = [
      await sheet(U.musicResp, leader),
      await sheet(U.programResp, leader),
    ];
    expect(mine).toMatchObject({
      own: true,
      accountBirthday: { day: 9, month: 7, year: 1979 },
    });
    expect(coordinator?.accountBirthday).toEqual({
      day: 9,
      month: 7,
      year: null,
    });
    await unlink(U.musicResp);
  });
  it("la nombran solo esa función y las dos que la escriben, que no la devuelven", async () => {
    const r = await w.db.query<{ f: string }>(
      `select n.nspname||'.'||p.proname f from pg_proc p join pg_namespace n on n.oid=p.pronamespace
        where n.nspname in ('public','private') and p.prosrc ~* 'birth_date' order by 1`,
    );
    expect(r.rows.map((x) => x.f)).toEqual([
      "private.account_birthday",
      "public.complete_my_profile",
      "public.delete_member_account",
    ]);
  });
  it("quien no está en la audiencia no lo lee ni llamando a la función privada", async () => {
    for (const [name, user] of roles(OUTSIDE)) {
      const r = await w.as<{ d: unknown }>(
        user,
        `select private.account_birthday('${org}','${ana}') d`,
      );
      expect(r.rows[0].d, name).toBeNull();
    }
  });
  it("sigue sin abrir el perfil, ni su fecha, al Coordinador ni al Responsable", async () => {
    for (const user of [U.programResp, U.musicResp])
      expect(
        (
          await w.as(
            user,
            `select phone,birth_date from public.profiles where user_id='${id(U.plain)}'`,
          )
        ).rows,
      ).toEqual([]);
  });
  // Con otra iglesia viva la eliminación no borra la fecha ni el vínculo del
  // perfil: lo único que la deja afuera es la membresía eliminada de esta.
  it("una cuenta eliminada de esta iglesia deja de contar aunque siga en otra", async () => {
    await unlink(U.plain);
    await w.db.exec(
      `insert into public.memberships(org_id,user_id,status) values('${otherOrg}','${id(U.other)}','approved')`,
    );
    await link(U.other, ana);
    await w.db.exec(
      `update public.profiles set birth_date='1985-06-02' where user_id='${id(U.other)}'`,
    );
    expect(await sheet(U.admin)).toMatchObject({
      accountBirthday: { day: 2, month: 6, year: 1985 },
      invitation: { account: true },
    });
    expect(
      await outcome(
        U.admin,
        `select public.delete_member_account('${org}','${id(U.other)}',true)`,
      ),
    ).toBe("ALLOWED");
    const kept = await w.db.query(
      `select person_id,birth_date::text from public.profiles where user_id='${id(U.other)}'`,
    );
    expect(kept.rows).toEqual([{ person_id: ana, birth_date: "1985-06-02" }]);
    expect(await sheet(U.admin)).toMatchObject({
      accountBirthday: null,
      birthday: { day: 15 },
      invitation: { account: false },
    });
    await unlink(U.other);
  });
});

describe("la nota no es para la persona de la que habla", () => {
  it("un Integrante no la lee ni la escribe en su propia ficha", async () => {
    await link(U.musicCollab, ana);
    expect(await sheet(U.musicCollab)).toBeNull();
    expect(await saveNote(U.musicCollab, "x", "tres")).toMatch(/^42501/);
    await unlink(U.musicCollab);
  });
  it("tampoco el Responsable, el Coordinador ni Admin en la suya, y otros sí la leen", async () => {
    for (const [user, person, other] of [
      [U.musicResp, leader, U.admin],
      [U.programResp, noTeam, U.admin],
      [U.admin, chief, U.programResp],
    ] as const) {
      await link(user, person);
      expect(await saveNote(other, "Sobre vos", null, person)).toBe("ALLOWED");
      // El Responsable pierde por su propia fila la lectura de su ficha o la
      // conserva sin la nota: en ningún caso la ve.
      const mine = await sheet(user, person);
      expect(mine?.note ?? null, `${user}`).toBeNull();
      if (mine) expect(mine.own, `${user}`).toBe(true);
      expect(
        (
          await w.as(
            user,
            `select note from public.person_notes where person_id='${person}'`,
          )
        ).rows,
        `${user} por la tabla`,
      ).toEqual([]);
      expect(await saveNote(user, "", "Sobre vos", person)).toMatch(/^42501/);
      expect(
        await outcome(
          user,
          `select private.save_person_note('${org}','${person}','')`,
        ),
      ).toMatch(/^42501/);
      expect((await sheet(other, person))?.note).toBe("Sobre vos");
      await unlink(user);
    }
  });
});

describe("el estado de la invitación", () => {
  const invite = async (level: string) => {
    await w.db.exec(
      `delete from public.directory_access_requests where person_id='${ana}'`,
    );
    const { rows } = await w.as<{ id: string }>(
      U.admin,
      `select public.invite_person_access('${org}','${ana}','ana@example.invalid',null,'${JSON.stringify([{ team: w.teams.music, level }])}'::jsonb) id`,
    );
    await w.db.exec(
      `update public.directory_access_requests set status='pending',invited_at='2026-12-20T15:00:00Z',expires_at='2027-01-19T15:00:00Z' where id='${rows[0].id}'`,
    );
    return rows[0].id;
  };
  it("el Coordinador lo ve aunque la invitación no sea de las que él puede mandar", async () => {
    const request = await invite("responsible");
    // Antes: la tabla no le muestra nada.
    expect(
      (
        await w.as(
          U.programResp,
          `select status from public.directory_access_requests where id='${request}'`,
        )
      ).rows,
    ).toEqual([]);
    for (const user of [U.programResp, U.musicResp])
      expect((await sheet(user))?.invitation.request).toMatchObject({
        status: "pending",
        manage: null,
      });
    expect((await sheet(U.admin))?.invitation.request?.manage).toBe(request);
    expect(
      await outcome(
        U.programResp,
        `select public.renew_directory_invitation('${org}','${request}')`,
      ),
    ).toMatch(/Forbidden/);
  });
  it("puede renovarla quien ya podía", async () => {
    const request = await invite("collaborator");
    for (const user of [U.admin, U.programResp, U.musicResp])
      expect((await sheet(user))?.invitation.request?.manage, `${user}`).toBe(
        request,
      );
  });
  it("solo estado y fechas: ni correo, ni rol ofrecido, ni quién invitó, ni enlace", async () => {
    const created = await w.as<{ r: { id: string; token: string } }>(
      U.admin,
      `select public.create_person_link('${org}','${noTeam}','${w.teams.music}','link') r`,
    );
    const { id: linkId, token } = created.rows[0].r;
    const stored = await w.db.query<{ token_hash: string }>(
      `select token_hash from public.member_invite_links where id='${linkId}'`,
    );
    const email = (await sheet(U.programResp))?.invitation;
    expect(Object.keys(email?.request ?? {}).sort()).toEqual([
      "expiresAt",
      "manage",
      "sentAt",
      "status",
    ]);
    expect(JSON.stringify(email)).not.toContain("ana@example.invalid");
    const shared = (await sheet(U.programResp, noTeam))?.invitation;
    expect(Object.keys(shared?.link ?? {}).sort()).toEqual([
      "createdAt",
      "expiresAt",
    ]);
    for (const secret of [token, stored.rows[0].token_hash, linkId])
      expect(JSON.stringify(shared)).not.toContain(secret);
  });
  it("un enlace cancelado y un QR no cuentan", async () => {
    await w.db.exec(
      `update public.member_invite_links set cancelled_at=now() where person_id='${noTeam}'`,
    );
    await w.as(
      U.admin,
      `select public.create_person_link('${org}','${noTeam}','${w.teams.music}','qr')`,
    );
    expect((await sheet(U.admin, noTeam))?.invitation.link).toBeNull();
  });
  it("fuera de la audiencia no se sabe nada, tampoco por la función privada", async () => {
    for (const [name, user] of roles(OUTSIDE)) {
      const r = await w.as<{ i: unknown }>(
        user,
        `select private.person_invitation('${org}','${ana}') i`,
      );
      expect(r.rows[0].i, name).toBeNull();
    }
  });
});
