import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { U, World, id, org } from "../helpers/access-world";
import { pgliteClient } from "./support/pglite-client";

// Entrega 7: «Ejemplo» asks the date and the time and creates the meeting,
// through the real action, every migration and its policies.
const session = vi.hoisted(() => ({
  current: null as null | {
    state: string;
    orgId: string;
    client: { rpc: (...args: never[]) => Promise<unknown> };
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => session.current,
  accessContext: async () => session.current,
}));
import { createMeeting } from "@/app/(interno)/cronograma/actions";
import { creationPreview } from "@/app/(interno)/cronograma/nueva/preview-actions";

let w: World;
const rows = async <T = Record<string, unknown>>(sql: string) =>
  (await w.db.query<T>(sql)).rows;
const count = async (table: string) =>
  (
    await rows<{ n: number }>(
      `select count(*)::int as n from public.${table} where org_id='${org}'`,
    )
  )[0]!.n;
const signIn = (user: number) => {
  const client = pgliteClient(w.db, id(user));
  session.current = { state: "approved", orgId: org, client: client as never };
  return client;
};
const uuid = (n: number) =>
  `96000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const form = (request: number, extra: Record<string, string> = {}) => {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    title: "Culto dominical",
    date: "2099-11-15",
    startLocalTime: "18:30",
    example: "1",
    requestId: uuid(request),
    ...extra,
  }))
    data.set(key, value);
  return data;
};
const create = (data: FormData) => createMeeting({ message: "" }, data);

beforeAll(async () => {
  w = await World.create();
  await w.save(U.programCollab, null, [
    { team: w.teams.program!, level: "collaborator" },
  ]);
  await w.db.exec(
    `insert into public.roles(org_id,team_id,name) values('${org}','${w.teams.music}','Voz'),('${org}','${w.teams.sound}','Consola'),('${org}','${w.teams.sound}','Otra')`,
  );
});
afterAll(async () => await w.db.close());
beforeEach(() => void signIn(U.admin));

// One church walked in order: what fails first leaves nothing for what follows.
describe("a meeting from the example", () => {
  it("says what it will create without keeping anything", async () => {
    const preview = await creationPreview({
      date: "2099-11-15",
      copySource: "",
      templateId: "",
      teamIds: [],
      structure: true,
      responsibles: true,
      example: true,
    });
    expect(preview).toMatchObject({
      ok: true,
      preview: { activities: 6, minutes: 80, posts: 3 },
    });
    expect(await count("meeting_templates")).toBe(0);
  });

  it("asks for the date before keeping anything", async () => {
    const result = await create(form(1, { date: "" }));
    expect(result.fieldErrors).toHaveProperty("date");
    expect(await count("meeting_templates")).toBe(0);
  });

  it("creates nothing for who may not keep templates", async () => {
    signIn(U.programCollab);
    expect(await create(form(2))).toMatchObject({
      message: "No se guardó nada. Lo que elegiste sigue acá.",
    });
    expect(await count("meetings")).toBe(0);
    expect(await count("meeting_templates")).toBe(0);
  });

  it("leaves no template when the meeting could not be made", async () => {
    const client = signIn(U.admin);
    const rpc = client.rpc;
    client.rpc = async (name, args) =>
      name === "create_meeting_whole"
        ? { data: null, error: { code: "P0001", message: "x" } }
        : rpc(name, args);
    expect((await create(form(3))).fieldErrors?.retry).toBe("notCreated");
    expect(await count("meeting_templates")).toBe(0);
  });

  it("creates it on that day and time, with its activities, posts and teams", async () => {
    await expect(create(form(4))).rejects.toThrow(
      /^redirect:\/cronograma\/[0-9a-f-]{36}\?creada=1$/,
    );
    const [meeting] = await rows<{ id: string; draft_revision_id: string }>(
      `select id,draft_revision_id from public.meetings where title='Culto dominical' and date='2099-11-15' and start_local_time='18:30'`,
    );
    const blocks = await rows<{ name: string; duration_seconds: number }>(
      `select name,duration_seconds from public.meeting_blocks where revision_id='${meeting!.draft_revision_id}' order by sort_order`,
    );
    expect(blocks.map((b) => [b.name, b.duration_seconds / 60])).toEqual([
      ["Bienvenida", 5],
      ["Alabanza", 25],
      ["Anuncios", 5],
      ["Ofrenda", 5],
      ["Prédica", 35],
      ["Oración final", 5],
    ]);
    expect(await count("meeting_required_positions")).toBe(3);
    const teams = await rows<{ team_id: string }>(
      `select team_id from public.meeting_teams where meeting_id='${meeting!.id}'`,
    );
    expect(teams.map((t) => t.team_id).sort()).toEqual(
      [w.teams.music!, w.teams.sound!].sort(),
    );
  });

  it("a retry of the same attempt makes neither a second meeting nor a second template", async () => {
    // The clash it meets is the meeting this same attempt created.
    await expect(create(form(4))).rejects.toThrow("redirect:/cronograma/");
    expect(await count("meetings")).toBe(1);
    expect(await count("meeting_templates")).toBe(1);
  });
});
