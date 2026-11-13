import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, org } from "../helpers/access-world";

// V2 stage 2, S3: «Sonido Stream» is a sixth base team (key sound_stream),
// independent from Sonido and Stream, with the same protection as the others.
let w: World;
beforeAll(async () => {
  w = await World.create();
});
afterAll(async () => await w.db.close());

const sql = (s: string) => w.db.query<Record<string, unknown>>(s);

describe("Sonido Stream base team", () => {
  it("exists next to the other five, as its own team", async () => {
    expect(Object.keys(w.teams).sort()).toEqual([
      "multimedia",
      "music",
      "program",
      "sound",
      "sound_stream",
      "stream",
    ]);
    expect(new Set(Object.values(w.teams)).size).toBe(6);
    const r = await sql(
      `select name from public.teams where id='${w.teams.sound_stream}'`,
    );
    expect(r.rows[0].name).toBe("Sonido Stream");
  });

  it("ensure_base_teams is idempotent", async () => {
    await sql(`select private.ensure_base_teams('${org}')`);
    const r = await sql(
      `select count(*)::int n from public.teams where org_id='${org}' and area_key is not null`,
    );
    expect(r.rows[0].n).toBe(6);
  });

  it("an existing team named «sonido  stream» is adopted instead of duplicated", async () => {
    await w.db.exec(
      `insert into public.organizations(id,name,slug) values('97000000-0000-4000-8000-000000000150','Adopta','adopta');
       insert into public.teams(org_id,name) values('97000000-0000-4000-8000-000000000150','Sonido  Stream');
       select private.ensure_base_teams('97000000-0000-4000-8000-000000000150');`,
    );
    const r = await sql(
      `select count(*)::int n, min(name) name from public.teams where org_id='97000000-0000-4000-8000-000000000150' and area_key='sound_stream'`,
    );
    expect(r.rows[0]).toEqual({ n: 1, name: "Sonido  Stream" });
  });

  it("is locked: not renamed, archived or deleted by a Responsable; the key is not movable", async () => {
    const t = w.teams.sound_stream;
    await w.save(U.soundResp, null, [{ team: t, level: "responsible" }]);
    for (const stmt of [
      `update public.teams set name='Otro' where id='${t}'`,
      `update public.teams set active=false where id='${t}'`,
      `delete from public.teams where id='${t}'`,
      `update public.teams set area_key=null where id='${t}'`,
    ])
      await expect(w.as(U.soundResp, stmt)).rejects.toThrow(
        /Base team is locked|row-level|violates/,
      );
    await w.save(U.soundResp, null, []);
  });

  it("has its own roster: a Responsable of Sonido has nothing in Sonido Stream", async () => {
    await w.save(U.soundResp, null, [
      { team: w.teams.sound, level: "responsible" },
    ]);
    expect(await w.can(U.soundResp, "assign", w.teams.sound)).toBe(true);
    expect(await w.can(U.soundResp, "assign", w.teams.sound_stream)).toBe(
      false,
    );
    await w.save(U.soundCollab, null, [
      { team: w.teams.sound_stream, level: "collaborator" },
    ]);
    const r = await w.as(
      U.soundCollab,
      `select level from public.area_roles where team_id='${w.teams.sound_stream}'`,
    );
    expect(r.rows).toEqual([{ level: "collaborator" }]);
    await w.save(U.soundResp, null, []);
    await w.save(U.soundCollab, null, []);
  });

  it("another organization gets the same six keys and its own team ids", async () => {
    await sql(
      `select private.ensure_base_teams('97000000-0000-4000-8000-000000000101')`,
    );
    const r = await sql(
      `select count(*)::int n from public.teams where org_id='97000000-0000-4000-8000-000000000101' and area_key is not null`,
    );
    expect(r.rows[0].n).toBe(6);
  });

  // V2 E17 T1: «Stream» se ve como «Transmisión»; la clave interna no cambia.
  describe("Transmisión (nombre visible del equipo stream)", () => {
    it("el equipo de clave stream se llama «Transmisión» y «Sonido Stream» sigue", async () => {
      const r = await sql(
        `select area_key, name from public.teams where org_id='${org}' and area_key in ('stream','sound_stream') order by area_key`,
      );
      expect(r.rows).toEqual([
        { area_key: "sound_stream", name: "Sonido Stream" },
        { area_key: "stream", name: "Transmisión" },
      ]);
    });

    it("area_key_for acepta transmision y stream; los otros cinco quedan igual", async () => {
      const names = [
        "Transmisión",
        " TRANSMISION ",
        "Stream",
        "Sonido Stream",
        "Música",
        "Sonido",
        "Multimedia",
        "Programa",
        "Bienvenida",
      ];
      const r = await sql(
        `select private.area_key_for(n) as k from unnest(array[${names.map((n) => `'${n}'`).join(",")}]) with ordinality t(n,o) order by o`,
      );
      expect(r.rows.map((x) => x.k)).toEqual([
        "stream",
        "stream",
        "stream",
        "sound_stream",
        "music",
        "sound",
        "multimedia",
        "program",
        null,
      ]);
    });

    it("ensure_base_teams crea «Transmisión» en una organización nueva", async () => {
      const o = "97000000-0000-4000-8000-000000000160";
      await w.db.exec(
        `insert into public.organizations(id,name,slug) values('${o}','Nueva','nueva-transmision');
         select private.ensure_base_teams('${o}');`,
      );
      const r = await sql(
        `select name from public.teams where org_id='${o}' and area_key='stream'`,
      );
      expect(r.rows).toEqual([{ name: "Transmisión" }]);
    });

    it("crear otro equipo «Transmisión» sigue bloqueado", async () => {
      await w.save(U.soundResp, null, [
        { team: w.teams.sound, level: "responsible" },
      ]);
      await expect(
        w.as(
          U.soundResp,
          `insert into public.teams(org_id,name) values('${org}','Transmisión')`,
        ),
      ).rejects.toThrow(/Base team is locked|row-level|violates|duplicate/);
      await w.save(U.soundResp, null, []);
    });
  });
});
