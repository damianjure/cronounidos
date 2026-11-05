import { beforeAll, afterAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  createWorld,
  id,
  meeting,
  multimedia,
  org,
} from "../helpers/music-fixture";

// The Material screen only offers what the caller can actually do: «Solo ve»
// of Multimedia reads, Colabora/Responsable write, Producción/Admin add notes.
let db: Db;
const caps = async (u: number) =>
  (await as(db, u, `select public.material_capabilities('${meeting}') as c`))
    .rows[0].c;

beforeAll(async () => {
  db = await createWorld();
  await db.exec(
    `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(U.plain)}','${multimedia}','viewer')`,
  );
});
afterAll(async () => await db.close());

describe("material capabilities", () => {
  it("lets Multimedia Responsable and Colabora mark and link", async () => {
    for (const u of [U.mmResp, U.mmCollab]) {
      const c = await caps(u);
      expect(c.canMark).toBe(true);
      expect(c.canLink).toBe(true);
    }
  });

  it("gives Multimedia Solo ve read-only access", async () => {
    const c = await caps(U.plain);
    expect(c).toMatchObject({
      canMark: false,
      canLink: false,
      canNoteAll: false,
      noteBlocks: [],
    });
  });

  it("lets Admin and Producción add notes and links but not mark", async () => {
    const admin = await caps(U.admin);
    expect(admin).toMatchObject({ canNoteAll: true, canLink: true });
    const prod = await caps(U.production);
    expect(prod).toMatchObject({ canNoteAll: true, canLink: true });
    expect(prod.canMark).toBe(false);
  });

  it("keeps the real gate: a viewer still cannot add a link", async () => {
    await expect(
      as(
        db,
        U.plain,
        `select public.add_block_link('${meeting}','${id(900)}','x','https://example.com/a')`,
      ),
    ).rejects.toThrow();
  });
});
