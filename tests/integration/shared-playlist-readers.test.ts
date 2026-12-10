import { beforeAll, afterAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  blockKey,
  createWorld,
  id,
  meeting,
  music,
  org,
} from "../helpers/music-fixture";

// S3 — la playlist guardada la ve cada equipo que recibe el repertorio
// (Multimedia, Sonido, Sonido Stream, Música y Coordinación), no solo Música.
// Quien no recibe el repertorio no la ve y editar sigue siendo de Música.
let db: Db;
const rehearsal = id(390),
  streamTeam = id(391);
const PL = "https://open.spotify.com/playlist/1234567890123456789012";
const getOf = async (m: string, u: number | null) =>
  (await as(db, u, `select public.get_repertoire('${m}') as r`)).rows[0].r;
const get = (u: number | null) => getOf(meeting, u);

beforeAll(async () => {
  db = await createWorld();
  // The fixture's «Stream» team is area `stream`; add a real Sonido Stream team
  // (area `sound_stream`) and move the stream collaborator there.
  await db.exec(
    `insert into public.teams(id,org_id,name) values('${streamTeam}','${org}','Sonido Stream');
insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values('${rehearsal}','${org}','Ensayo de Música',current_date+4,'19:00','${music}')`,
  );
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${id(U.admin)}',false);select public.save_member_access('${org}','${id(U.streamCollab)}','${id(U.streamCollab + 1000)}',null,'${JSON.stringify([{ team: streamTeam, level: "collaborator" }])}'::jsonb);reset role`,
  );
  const song = (
    await as(
      db,
      U.musicResp,
      `select public.add_library_song('${org}','Canción Uno','X','both') as s`,
    )
  ).rows[0].s as string;
  await as(
    db,
    U.musicResp,
    `select public.save_repertoire('${meeting}','${JSON.stringify([{ songId: song, blockKey, key: "G" }])}'::jsonb,'${PL}',0)`,
  );
});
afterAll(async () => await db.close());

describe("saved playlist of a repertoire", () => {
  it("is read by Multimedia, Sonido, Sonido Stream, Música and Coordinación", async () => {
    for (const u of [
      U.mmResp,
      U.mmCollab,
      U.soundResp,
      U.streamCollab,
      U.musicResp,
      U.admin,
    ])
      expect(
        (await get(u).catch((e) => `error ${e.message}`)).playlist,
        `user ${u}`,
      ).toBe(PL);
  });

  it("is not read by a member whose team does not receive the repertoire", async () => {
    for (const u of [U.plain, U.pastor]) {
      const r = await get(u).catch(() => null);
      expect(r?.playlist ?? null, `user ${u}`).toBeNull();
      expect(JSON.stringify(r)).not.toContain(PL);
    }
    await expect(get(U.foreignResp)).rejects.toThrow(/Forbidden/);
    await expect(get(null)).rejects.toThrow();
  });

  it("is not read by Multimedia outside the audience of another team's rehearsal", async () => {
    for (const u of [U.mmResp, U.mmCollab])
      await expect(getOf(rehearsal, u), `user ${u}`).rejects.toThrow(
        /Forbidden/,
      );
  });

  it("is still edited only by Música", async () => {
    for (const u of [U.mmResp, U.soundResp, U.plain])
      await expect(
        as(
          db,
          u,
          `select public.save_repertoire('${meeting}','[]'::jsonb,null,0)`,
        ),
      ).rejects.toThrow();
    expect((await get(U.admin)).playlist).toBe(PL);
  });
});
