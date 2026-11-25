import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// V2 E17 T8 (S8): eliminar una cuenta es una desactivación definitiva (P11): estado
// «eliminada», sin borrar la fila de Auth ni la persona ni su historial. Solo
// Administración, con confirmación explícita y tras ver los efectos.
let w: World;
const ids = {
  person: id(800),
  role: id(810),
  meeting: id(820),
  pos: id(830),
  asg: id(840),
};
const preview = (by: number | null, user: number) =>
  w.as<{ p: Record<string, unknown> }>(
    by,
    `select public.account_deletion_preview('${org}','${id(user)}') as p`,
  );
const del = (by: number | null, user: number, confirm: string = "true") =>
  w.as(
    by,
    `select public.delete_member_account('${org}','${id(user)}',${confirm})`,
  );
const status = async (user: number) =>
  (
    await w.db.query<{ status: string }>(
      `select status from public.memberships where org_id='${org}' and user_id='${id(user)}'`,
    )
  ).rows[0]?.status;

beforeAll(async () => {
  w = await World.create(0, PRODUCTION_CLEANUP);
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundCollab, null, [{ team: t.sound, level: "collaborator" }]);
  await w.db.exec(`
    insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.other)}','administer',null);
    insert into public.pastor_access(org_id,user_id) values('${org}','${id(U.musicCollab)}');
    insert into public.special_roles(org_id,user_id,role) values('${org}','${id(U.musicCollab)}','production');
    insert into public.people(id,org_id,first_name,last_name) values('${ids.person}','${org}','Ana','Ficticia');
    update public.profiles set person_id='${ids.person}', org_id='${org}' where user_id='${id(U.musicCollab)}';
    insert into public.roles(id,org_id,team_id,name) values('${ids.role}','${org}',null,'Apoyo');
    insert into public.meetings(id,org_id,title,date,start_local_time) values('${ids.meeting}','${org}','Futura',current_date+5,'10:00');
    insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${ids.pos}','${org}','${ids.meeting}','${t.music}','${ids.role}','required',1);
    insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,status) values('${ids.asg}','${org}','${ids.meeting}','${ids.pos}','${ids.person}','${t.music}','confirmed');`);
});
afterAll(async () => await w.db.close());

describe("quién puede y con qué confirmación", () => {
  it("solo Administración ve los efectos y elimina; anon no", async () => {
    for (const who of [U.musicResp, U.programResp, U.plain, U.musicCollab]) {
      await expect(preview(who, U.soundCollab)).rejects.toThrow(/Forbidden/);
      await expect(del(who, U.soundCollab)).rejects.toThrow(/Forbidden/);
    }
    await expect(preview(null, U.soundCollab)).rejects.toThrow(
      /permission denied/,
    );
    await expect(del(null, U.soundCollab)).rejects.toThrow(/permission denied/);
    expect(await status(U.soundCollab)).toBe("approved");
  });

  it("pide confirmación explícita: sin true no hace nada", async () => {
    for (const c of ["false", "null"])
      await expect(del(U.admin, U.soundCollab, c)).rejects.toThrow(
        /Confirmation required/,
      );
    expect(await status(U.soundCollab)).toBe("approved");
  });

  it("no elimina la cuenta propia ni la de otra organización, y quien fue eliminado ya no puede eliminar", async () => {
    await expect(del(U.admin, U.admin)).rejects.toThrow(
      /Forbidden|own account/,
    );
    await expect(del(U.admin, U.foreignAdmin)).rejects.toThrow(
      /Membership required/,
    );
    await del(U.admin, U.other); // queda solo el administrador U.admin
    await expect(del(U.other, U.admin)).rejects.toThrow();
    expect(await status(U.admin)).toBe("approved");
  });
});

describe("los efectos se muestran antes", () => {
  it("lista asignaciones futuras, equipos que conduce y a los que pertenece", async () => {
    const p = (await preview(U.admin, U.musicCollab)).rows[0].p as {
      future_assignments: number;
      leads_teams: string[];
      member_teams: string[];
    };
    expect(p.future_assignments).toBe(1);
    expect(p.leads_teams).toEqual([]);
    expect(p.member_teams).toEqual(["Música"]);
    const lead = (await preview(U.admin, U.musicResp)).rows[0].p as {
      leads_teams: string[];
    };
    expect(lead.leads_teams).toEqual(["Música"]);
  });

  it("mirar no cambia nada", async () => {
    expect(await status(U.musicCollab)).toBe("approved");
  });
});

describe("eliminar", () => {
  it("la cuenta queda «eliminada», no entra, y la persona, la fila de Auth y el historial quedan", async () => {
    await del(U.admin, U.musicCollab);
    expect(await status(U.musicCollab)).toBe("deleted");
    const entra = await w.as<{ ok: boolean }>(
      U.musicCollab,
      `select private.is_member('${org}') as ok`,
    );
    expect(entra.rows[0].ok).toBe(false);
    expect(
      (
        await w.db.query(
          `select 1 from auth.users where id='${id(U.musicCollab)}'`,
        )
      ).rows,
    ).toHaveLength(1);
    expect(
      (await w.db.query(`select 1 from public.people where id='${ids.person}'`))
        .rows,
    ).toHaveLength(1);
    const a = await w.db.query<{
      status: string;
      review_reason: string | null;
    }>(
      `select status,review_reason from public.assignments where id='${ids.asg}'`,
    );
    expect(a.rows[0]).toEqual({
      status: "pending",
      review_reason: "account_deleted",
    });
    const ev = await w.db.query<{ status: string; actor_user_id: string }>(
      `select status,actor_user_id from public.account_status_events where user_id='${id(U.musicCollab)}'`,
    );
    expect(ev.rows).toEqual([
      { status: "deleted", actor_user_id: id(U.admin) },
    ]);
    const roles = await w.db.query(
      `select 1 from public.area_roles where user_id='${id(U.musicCollab)}'`,
    );
    expect(roles.rows).toHaveLength(0);
  });

  it("no quedan roles especiales, Pastor ni permisos de la cuenta eliminada", async () => {
    for (const t of [
      "special_roles",
      "pastor_access",
      "area_roles",
      "member_faculties",
    ])
      expect(
        (
          await w.db.query(
            `select 1 from public.${t} where user_id='${id(U.musicCollab)}'`,
          )
        ).rows,
      ).toHaveLength(0);
    expect(
      (
        await w.db.query(
          `select 1 from public.permission_grants where subject_user_id='${id(U.musicCollab)}'`,
        )
      ).rows,
    ).toHaveLength(0);
  });

  it("ninguna ruta le vuelve a dar acceso", async () => {
    for (const sql of [
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(U.musicCollab)}','${w.teams.music}','collaborator')`,
      `insert into public.special_roles(org_id,user_id,role) values('${org}','${id(U.musicCollab)}','admin')`,
      `insert into public.pastor_access(org_id,user_id) values('${org}','${id(U.musicCollab)}')`,
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.musicCollab)}','read_agenda',null)`,
    ])
      await expect(w.db.exec(sql)).rejects.toThrow(/Account deleted/);
  });

  it("set_member_status no alcanza «eliminada»: solo la función con confirmación", async () => {
    await expect(
      w.as(
        U.admin,
        `select public.set_member_status('${org}','${id(U.programResp)}','deleted')`,
      ),
    ).rejects.toThrow(/Use delete_member_account/);
    expect(await status(U.programResp)).toBe("approved");
  });

  it("avisa a los Responsables afectados y a Programa", async () => {
    for (const u of [U.musicResp, U.programResp]) {
      const r = await w.db.query(
        `select 1 from public.assignment_notifications where user_id='${id(u)}' and kind='suspension_review'`,
      );
      expect(r.rows).toHaveLength(1);
    }
  });

  it("es definitiva: nadie la reaprueba ni la reactiva", async () => {
    await expect(
      w.as(
        U.admin,
        `select public.approve_member('${org}','${id(U.musicCollab)}','member')`,
      ),
    ).rejects.toThrow(/Account deleted/);
    await expect(
      w.db.exec(
        `update public.memberships set status='approved' where user_id='${id(U.musicCollab)}'`,
      ),
    ).rejects.toThrow(/Account deleted/);
    expect(await status(U.musicCollab)).toBe("deleted");
  });

  it("también se puede eliminar una cuenta suspendida, y eliminar dos veces no repite efectos", async () => {
    await w.as(
      U.admin,
      `select public.set_member_status('${org}','${id(U.soundCollab)}','suspended')`,
    );
    await w.db.exec(
      `update public.assignments set review_reason='account_suspended' where id='${ids.asg}'`,
    );
    await del(U.admin, U.soundCollab);
    expect(await status(U.soundCollab)).toBe("deleted");
    await expect(del(U.admin, U.soundCollab)).rejects.toThrow(
      /Membership required|Already deleted/,
    );
    const ev = await w.db.query(
      `select 1 from public.account_status_events where user_id='${id(U.soundCollab)}' and status='deleted'`,
    );
    expect(ev.rows).toHaveLength(1);
  });
});

// P11 (decidido por el propietario el 13/11/2026): eliminar una cuenta bloquea el
// ingreso, quita las identidades de ingreso y borra los datos de perfil; la
// persona, sus asignaciones y su historial se conservan; auth.users no se borra.
describe("P11: ingreso bloqueado, identidades y datos de perfil", () => {
  const T = U.programCollab; // cuenta con perfil completo y dos identidades
  const keep = U.viewer; // cuenta que no se toca: nada cambia
  const prof = async (u: number) =>
    (
      await w.db.query<Record<string, unknown>>(
        `select display_name,email,first_name,last_name,phone,birth_date,avatar_path,person_id from public.profiles where user_id='${id(u)}'`,
      )
    ).rows[0];
  const count = async (sql: string) => (await w.db.query(sql)).rows.length;
  beforeAll(async () => {
    await w.db.exec(`
      insert into public.people(id,org_id,first_name,last_name) values('${id(850)}','${org}','Bea','Ficticia');
      update public.profiles set org_id='${org}', person_id='${id(850)}', email='bea@example.invalid', first_name='Bea', last_name='Ficticia', display_name='Bea Ficticia',
        phone='+54 11 5555 0000', birth_date=date '1990-01-01', avatar_path='${id(T)}/avatar.png' where user_id='${id(T)}';
      update public.profiles set email='keep@example.invalid', first_name='Keep', last_name='Ficticia', phone='+54 11 5555 1111' where user_id='${id(keep)}';
      insert into auth.identities(user_id,provider) values('${id(T)}','google'),('${id(T)}','email'),('${id(keep)}','google');
      insert into auth.sessions(user_id) values('${id(T)}'),('${id(keep)}');`);
  });

  it("la vista previa dice que se bloquea el ingreso, cuántas identidades se quitan y que se borran los datos de perfil", async () => {
    const p = (await preview(U.admin, T)).rows[0].p as Record<string, unknown>;
    expect(p.removes_login).toBe(true);
    expect(p.identities).toBe(2);
    expect(p.profile_data_cleared).toBe(true);
    expect(p.person_kept).toBe(true);
  });

  it("eliminar bloquea el ingreso, quita identidades y sesiones, y borra los datos de perfil", async () => {
    await del(U.admin, T);
    const u = (
      await w.db.query<{ banned: boolean }>(
        `select banned_until > now() as banned from auth.users where id='${id(T)}'`,
      )
    ).rows;
    expect(u).toEqual([{ banned: true }]); // la fila de auth.users queda
    expect(
      await count(`select 1 from auth.identities where user_id='${id(T)}'`),
    ).toBe(0);
    expect(
      await count(`select 1 from auth.sessions where user_id='${id(T)}'`),
    ).toBe(0);
    const pr = await prof(T);
    expect(pr).toMatchObject({
      display_name: "Cuenta eliminada",
      email: null,
      first_name: null,
      last_name: null,
      phone: null,
      birth_date: null,
      avatar_path: null,
    });
  });

  it("la persona, su asignación y su historial se conservan", async () => {
    expect(pr_person(await prof(T))).toBe(id(850));
    expect(
      await count(
        `select 1 from public.people where id='${id(850)}' and first_name='Bea'`,
      ),
    ).toBe(1);
    expect(
      await count(
        `select 1 from public.account_status_events where user_id='${id(T)}' and status='deleted'`,
      ),
    ).toBe(1);
  });

  it("otras cuentas no se tocan", async () => {
    expect(await prof(keep)).toMatchObject({
      email: "keep@example.invalid",
      first_name: "Keep",
      phone: "+54 11 5555 1111",
    });
    expect(
      await count(`select 1 from auth.identities where user_id='${id(keep)}'`),
    ).toBe(1);
    expect(
      await count(`select 1 from auth.sessions where user_id='${id(keep)}'`),
    ).toBe(1);
    const b = await w.db.query(
      `select banned_until from auth.users where id='${id(keep)}'`,
    );
    expect(b.rows[0]).toEqual({ banned_until: null });
  });

  it("una sesión que quedó abierta no puede volver a cargar datos de perfil", async () => {
    await expect(
      w.as(
        T,
        `select public.complete_my_profile('Otra','Persona','+54 11 5555 2222',null,null,false)`,
      ),
    ).rejects.toThrow(/Account deleted/);
    expect((await prof(T)).first_name).toBeNull();
  });

  it("si la cuenta tiene otra organización viva, solo sale de esta: ingreso, identidades y perfil se mantienen", async () => {
    const S = U.plain;
    await w.db.exec(`
      insert into public.memberships(org_id,user_id,status) values('${otherOrg}','${id(S)}','approved');
      update public.profiles set first_name='Cora', phone='+54 11 5555 3333' where user_id='${id(S)}';
      insert into auth.identities(user_id,provider) values('${id(S)}','google');`);
    const p = (await preview(U.admin, S)).rows[0].p as Record<string, unknown>;
    expect(p.removes_login).toBe(false);
    expect(p.profile_data_cleared).toBe(false);
    await del(U.admin, S);
    expect(await status(S)).toBe("deleted");
    expect(
      await count(`select 1 from auth.identities where user_id='${id(S)}'`),
    ).toBe(1);
    expect((await prof(S)).first_name).toBe("Cora");
    const b = await w.db.query(
      `select banned_until from auth.users where id='${id(S)}'`,
    );
    expect(b.rows[0]).toEqual({ banned_until: null });
  });
});
const pr_person = (r: Record<string, unknown>) => r.person_id;
