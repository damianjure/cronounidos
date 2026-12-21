import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  id,
  as,
  createWorld,
  org,
  sound,
} from "../helpers/music-fixture";

// Notas: quién la lee, última respuesta en la lista y equipo de cada candidato.
// Mundo completo (sin ventana): usa la migración que agrega esos campos.
let db: Db;
const arr = (xs: string[]) =>
  xs.length
    ? `array[${xs.map((x) => `'${x}'`).join(",")}]::uuid[]`
    : "array[]::uuid[]";
const mk = async (author: number, mentions: number[]) =>
  (
    await as(
      db,
      author,
      `select public.create_team_note('${org}',null,${arr([sound])},${arr(mentions.map((n) => id(n)))},'TEXTO-NOTA') as id`,
    )
  ).rows[0].id as string;
const open = (u: number, nid: string) =>
  as(db, u, `select public.open_team_note('${nid}') as n`);
const reply = (u: number, nid: string, body: string) =>
  as(db, u, `select public.reply_team_note('${nid}','${body}') as id`);

beforeAll(async () => {
  db = await createWorld();
});
afterAll(async () => await db.close());

type Detail = { mentions: { name: string; me: boolean }[]; mine: boolean };
type Row = {
  id: string;
  lastReplyAt: string | null;
  lastReplyAuthor: string | null;
  lastReplyMine: boolean | null;
};
const row = async (u: number, nid: string) =>
  (
    (await as(db, u, `select public.list_team_notes('${org}') as r`)).rows[0]
      .r as Row[]
  ).find((r) => r.id === nid)!;

describe("quién la lee, última respuesta y equipo de cada candidato", () => {
  it("al abrir, cada mención dice si es quien mira", async () => {
    const n = await mk(U.musicCollab, [U.assigned]);
    const asRecipient = (await open(U.assigned, n)).rows[0].n as Detail;
    expect(asRecipient.mentions).toHaveLength(1);
    expect(asRecipient.mentions[0].me).toBe(true);
    const asAuthor = (await open(U.musicCollab, n)).rows[0].n as Detail;
    expect(asAuthor.mine).toBe(true);
    expect(asAuthor.mentions[0].me).toBe(false);
    expect(typeof asAuthor.mentions[0].name).toBe("string");
  });
  it("quien no la puede leer sigue recibiendo Forbidden", async () => {
    const n = await mk(U.musicCollab, [U.assigned]);
    await expect(open(U.soundResp, n)).rejects.toThrow();
  });
  it("la lista trae la última respuesta, sin texto, o nulos si no hay", async () => {
    const n = await mk(U.musicCollab, [U.assigned]);
    const before = await row(U.assigned, n);
    expect(before.lastReplyAt).toBeNull();
    expect(before.lastReplyAuthor).toBeNull();
    expect(before.lastReplyMine).toBeNull();
    await reply(U.assigned, n, "Primera");
    await reply(U.musicCollab, n, "TEXTO-RESPUESTA-SECRETO");
    const asRecipient = await row(U.assigned, n);
    expect(asRecipient.lastReplyAt).not.toBeNull();
    expect(asRecipient.lastReplyMine).toBe(false);
    expect(typeof asRecipient.lastReplyAuthor).toBe("string");
    expect((await row(U.musicCollab, n)).lastReplyMine).toBe(true);
    expect(JSON.stringify(asRecipient)).not.toContain(
      "TEXTO-RESPUESTA-SECRETO",
    );
  });
  it("cada candidato trae los equipos elegidos a los que pertenece", async () => {
    const r = (
      await as(
        db,
        U.musicCollab,
        `select public.team_note_candidates('${org}',${arr([sound])}) as r`,
      )
    ).rows[0].r as { userId: string; teams: string[] }[];
    const tomas = r.find((x) => x.userId === id(U.assigned));
    expect(tomas?.teams).toEqual(["Sonido"]);
  });
  it("quien no envía notas no recibe candidatos", async () => {
    await expect(
      as(
        db,
        U.plain,
        `select public.team_note_candidates('${org}',${arr([sound])})`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });
  it("la lista no trae la última respuesta de una nota que no puede leer", async () => {
    const n = await mk(U.musicCollab, [U.assigned]);
    await reply(U.assigned, n, "Solo para quien la lee");
    const rows = (
      await as(db, U.soundResp, `select public.list_team_notes('${org}') as r`)
    ).rows[0].r as Row[];
    expect(rows.find((r) => r.id === n)).toBeUndefined();
  });
});
