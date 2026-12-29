import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";
import { pgliteClient } from "./support/pglite-client";

// First run (tanda 5): the three actions and the «Tu primera reunión» reader,
// through their public interface, against every migration and its policies.
const session = vi.hoisted(() => ({
  current: null as null | { state: string; orgId: string; client: unknown },
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => session.current ?? { state: "anonymous" },
  accessContext: async () => session.current ?? { state: "anonymous" },
}));

import { createRoles } from "@/app/(interno)/personas/roles/actions";
import {
  addExistingPerson,
  createPeople,
} from "@/app/(interno)/personas/cargar/actions";
import { createTemplate } from "@/app/(interno)/cronograma/catalogos/actions";
import {
  anyPublished,
  loadFirstMeeting as loadCard,
} from "@/lib/first-meeting-read";
import { EXAMPLE_TEMPLATE } from "@/lib/editor/template-form";
import { EditorPermissionDeniedError } from "@/lib/editor/server";

let w: World;
const TODAY = "2099-11-09"; // a Monday; the next Sunday is 2099-11-15

const clientOf = (user: number) => pgliteClient(w.db, id(user));
function signIn(user: number | null) {
  session.current =
    user === null
      ? null
      : { state: "approved", orgId: org, client: clientOf(user) };
}
/** As Inicio does it: whether anything was published is asked first. */
const loadFirstMeeting = async (
  client: Parameters<typeof loadCard>[0],
  orgId: string,
  today: string,
) => loadCard(client, orgId, today, await anyPublished(client, orgId));
const card = (user: number) =>
  loadFirstMeeting(clientOf(user) as never, org, TODAY);
const rows = async <T = Record<string, unknown>>(sql: string) =>
  (await w.db.query<T>(sql)).rows;
const count = async (table: string, where = "true") =>
  (
    await rows<{ n: number }>(
      `select count(*)::int as n from public.${table} where ${where}`,
    )
  )[0]!.n;
const roleNames = async (team: string) =>
  (
    await rows<{ name: string }>(
      `select name from public.roles where team_id='${team}' and active order by name`,
    )
  ).map((r) => r.name);
const rolesForm = (list: [string, string][], other?: [string, string]) => {
  const form = new FormData();
  for (const [team, name] of list) form.append("role", `${team}:${name}`);
  if (other) {
    form.set("otherTeam", other[0]);
    form.set("other", other[1]);
  }
  return form;
};
const uuid = (n: number) =>
  `98000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const person = (n: number, lastName = `Ficticia${n}`) => ({
  requestId: uuid(n),
  firstName: "Persona",
  lastName,
});
const templateForm = (
  fields: Record<string, string>,
  positions: string[] = [],
) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  for (const p of positions) form.append("position", p);
  return form;
};
const roleId = async (team: string, name: string) =>
  (
    await rows<{ id: string }>(
      `select id from public.roles where team_id='${team}' and name='${name}'`,
    )
  )[0]!.id;

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program!, level: "responsible" },
  ]);
  await w.save(U.programCollab, null, [
    { team: t.program!, level: "collaborator" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music!, level: "responsible" }]);
});
afterAll(async () => await w.db.close());
beforeEach(() => signIn(U.admin));

// The suite walks one church from empty to its first published meeting, so the
// order of the blocks matters.
describe("an empty church", () => {
  it("offers Admin the four steps, roles first", async () => {
    expect(await card(U.admin)).toEqual({
      date: "2099-11-15",
      time: "10:00",
      isDraft: false,
      steps: [
        {
          name: "Funciones de los equipos",
          done: false,
          detail: "Qué hace cada persona",
        },
        { name: "Personas", done: false, detail: "Solo vos por ahora" },
        { name: "Reunión", done: false, detail: "Actividades y puestos" },
        { name: "Publicar", done: false, detail: "Recién ahí se avisa" },
      ],
      action: { label: "Cargar las funciones", href: "/personas/roles" },
    });
  });
});

describe("who else sees the card, and failed reads", () => {
  it("offers the roles to whoever runs Programa, over every team", async () => {
    const result = await card(U.programResp);
    expect(result!.steps[0]!.detail).toBe("Qué hace cada persona");
    expect(result!.action.href).toBe("/personas/roles");
  });
  it("names to the rest of Coordinación the teams they cannot load", async () => {
    const result = await card(U.programCollab);
    expect(result!.steps[0]!.detail).toMatch(
      /^.*Música.* y .*: las carga Admin o su responsable$/,
    );
    expect(result!.action.href).not.toBe("/personas/roles");
  });

  // The same client, with one table answering an error.
  const failing = (table: string) => {
    const client = clientOf(U.admin);
    const broken: unknown = new Proxy(
      {},
      {
        get: (_, key) =>
          key === "then"
            ? (ok: (v: unknown) => unknown) =>
                Promise.resolve({
                  data: null,
                  count: null,
                  error: { message: "unavailable" },
                }).then(ok)
            : () => broken,
      },
    );
    return {
      rpc: client.rpc,
      from: (name: string) => (name === table ? broken : client.from(name)),
    } as never;
  };

  it("shows no card when the meetings cannot be read", async () => {
    expect(await loadFirstMeeting(failing("meetings"), org, TODAY)).toBeNull();
  });
  it("leaves out the step it cannot read instead of guessing", async () => {
    for (const [table, step] of [
      ["roles", "Funciones de los equipos"],
      ["people", "Personas"],
    ] as const) {
      const result = await loadFirstMeeting(failing(table), org, TODAY);
      expect(result!.steps.map((s) => s.name)).not.toContain(step);
      expect(result!.steps).toHaveLength(3);
    }
  });
});

describe("createRoles", () => {
  it("refuses an account without permission and saves nothing", async () => {
    const before = await count("roles");
    signIn(U.plain);
    expect(await createRoles(rolesForm([[w.teams.sound!, "Consola"]]))).toEqual(
      {
        message:
          "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
      },
    );
    signIn(null);
    expect(await createRoles(rolesForm([[w.teams.sound!, "Consola"]]))).toEqual(
      { message: "Volvé a ingresar." },
    );
    expect(await count("roles")).toBe(before);
  });
  it("saves all or nothing when one team is not the account's", async () => {
    const before = await count("roles");
    signIn(U.musicResp);
    expect(
      await createRoles(
        rolesForm([
          [w.teams.music!, "Voz"],
          [w.teams.sound!, "Consola"],
        ]),
      ),
    ).toHaveProperty("message");
    expect(await count("roles")).toBe(before);
  });
  it("never writes into another church's team", async () => {
    await expect(
      createRoles(rolesForm([[w.foreignTeam, "Voz"]])),
    ).resolves.toHaveProperty("message");
    expect(await count("roles", `org_id='${otherOrg}'`)).toBe(0);
  });
  it("saves the picked roles and the written one, then goes back with ok", async () => {
    const t = w.teams;
    await expect(
      createRoles(
        rolesForm(
          [
            [t.music!, "Voz"],
            [t.music!, "Guitarra"],
            [t.sound!, "Consola"],
          ],
          [t.music!, "  Coro   juvenil "],
        ),
      ),
    ).rejects.toThrow("redirect:/personas/roles?ok=1");
    expect(await roleNames(t.music!)).toEqual(
      expect.arrayContaining(["Coro juvenil", "Guitarra", "Voz"]),
    );
    expect(await roleNames(t.sound!)).toContain("Consola");
  });
  it("skips what the team already has, ignoring accents and case", async () => {
    const before = await count("roles");
    expect(
      await createRoles(
        rolesForm([
          [w.teams.music!, "voz"],
          [w.teams.sound!, "CONSOLA"],
        ]),
      ),
    ).toEqual({ message: "Elegí o escribí una función que falte." });
    expect(await count("roles")).toBe(before);
  });
  it("lets the team's Responsable add to their own team", async () => {
    signIn(U.musicResp);
    await expect(
      createRoles(rolesForm([[w.teams.music!, "Teclado"]])),
    ).rejects.toThrow("redirect:/personas/roles?ok=1");
    expect(await roleNames(w.teams.music!)).toContain("Teclado");
  });
});

describe("createPeople and addExistingPerson", () => {
  it("refuses an account without «assign» and saves nothing", async () => {
    const before = await count("people");
    signIn(U.plain);
    const result = await createPeople({
      teamId: null,
      roleIds: [],
      people: [person(1)],
    });
    expect(result.results).toEqual([{ requestId: uuid(1), status: "failed" }]);
    expect(await count("people")).toBe(before);
  });
  it("saves each person in the team with their role, and invites nobody", async () => {
    const before = await count("people");
    const invitations = await count("directory_access_requests");
    const voice = await roleId(w.teams.music!, "Voz");
    const input = {
      teamId: w.teams.music!,
      roleIds: [voice],
      people: [person(11), person(12)],
    };
    const result = await createPeople(input);
    expect(result.results.map((r) => r.status)).toEqual(["saved", "saved"]);
    expect(await count("people")).toBe(before + 2);
    expect(
      await count(
        "team_member_roles",
        `team_id='${w.teams.music}' and role_id='${voice}'`,
      ),
    ).toBe(2);
    expect(await count("directory_access_requests")).toBe(invitations);

    // A retry of the same list creates nobody.
    const retry = await createPeople(input);
    expect(retry.results).toEqual(result.results);
    expect(await count("people")).toBe(before + 2);

    // Same request with other data: the first save already went through.
    const changed = await createPeople({
      ...input,
      people: [person(11, "Otro apellido")],
    });
    expect(changed.results).toEqual([
      { requestId: uuid(11), status: "changed" },
    ]);
    expect(await count("people")).toBe(before + 2);
  });
  it("adds an existing person to another team once, and refuses without permission", async () => {
    const [{ id: personId }] = await rows<{ id: string }>(
      `select id from public.people where last_name='Ficticia11'`,
    );
    const args = { teamId: w.teams.sound!, personId };
    const inSound = () =>
      count(
        "team_memberships",
        `team_id='${w.teams.sound}' and person_id='${personId}'`,
      );
    signIn(U.plain);
    expect(await addExistingPerson(args)).toEqual({
      ok: false,
      already: false,
    });
    expect(await inSound()).toBe(0);
    signIn(U.admin);
    expect(await addExistingPerson(args)).toEqual({ ok: true, already: false });
    expect(await addExistingPerson(args)).toMatchObject({ ok: true });
    expect(await inSound()).toBe(1);
  });
});

describe("createTemplate", () => {
  const example = async () => {
    const form = templateForm({ ...EXAMPLE_TEMPLATE }, [
      `${w.teams.music}:${await roleId(w.teams.music!, "Voz")}:2`,
      `${w.teams.sound}:${await roleId(w.teams.sound!, "Consola")}:1`,
      // A position left in zero is not part of the template.
      `${w.teams.music}:${await roleId(w.teams.music!, "Guitarra")}:0`,
    ]);
    return form;
  };

  it("is only for whoever arms meetings", async () => {
    for (const user of [U.plain, U.musicResp]) {
      signIn(user);
      await expect(createTemplate(await example())).rejects.toThrow(
        EditorPermissionDeniedError,
      );
    }
    expect(await count("meeting_templates")).toBe(0);
  });
  it("rejects what would make an unusable template", async () => {
    const voice = await roleId(w.teams.music!, "Voz");
    const cases = [
      templateForm({ name: "A", activities: "Bienvenida 5" }),
      templateForm({ name: "Vacía", activities: "  " }),
      templateForm({ name: "Minutos", activities: "Bienvenida 0" }),
      // A role that is not of the team it names.
      templateForm({ name: "Cruzada", activities: "Bienvenida 5" }, [
        `${w.teams.sound}:${voice}:1`,
      ]),
    ];
    for (const form of cases)
      expect(await createTemplate(form)).toHaveProperty("message");
    expect(await count("meeting_templates")).toBe(0);
  });
  it("saves the example with its six activities and its positions", async () => {
    await expect(createTemplate(await example())).rejects.toThrow(
      "redirect:/cronograma/catalogos?plantilla=1",
    );
    const [saved] = await rows<{
      name: string;
      definition_json: {
        blocks: { name: string; durationSeconds: number }[];
        requiredPositions: { quantity: number; priority: string }[];
      };
    }>(`select name,definition_json from public.meeting_templates`);
    expect(saved!.name).toBe("Culto dominical");
    expect(
      saved!.definition_json.blocks.map((b) => [
        b.name,
        b.durationSeconds / 60,
      ]),
    ).toEqual([
      ["Bienvenida", 5],
      ["Alabanza", 25],
      ["Anuncios", 5],
      ["Ofrenda", 5],
      ["Prédica", 35],
      ["Oración final", 5],
    ]);
    expect(
      saved!.definition_json.requiredPositions.map((p) => p.quantity),
    ).toEqual([2, 1]);
  });
  it("goes back to «Nueva reunión» with its date when asked from there", async () => {
    signIn(U.programResp);
    const form = templateForm({
      name: "Jueves",
      activities: "Oración 30",
      back: "nueva",
      date: "2099-11-19",
      volver: "inicio",
    });
    await expect(createTemplate(form)).rejects.toThrow(
      "redirect:/cronograma/nueva?date=2099-11-19&volver=inicio",
    );
    expect(await count("meeting_templates", "name='Jueves'")).toBe(1);
  });
});

describe("loadFirstMeeting along the way", () => {
  it("marks roles and people as done and offers to arm the meeting", async () => {
    const result = await card(U.admin);
    expect(result!.steps[0]).toMatchObject({ done: true });
    expect(result!.steps[0]!.detail).toMatch(/^\d+ funciones en 2 equipos$/);
    expect(result!.steps[1]).toMatchObject({
      done: true,
      detail: `${await count("people", `org_id='${org}' and active`)} cargadas`,
    });
    expect(result!.action).toEqual({
      label: "Armar la reunión",
      href: "/cronograma/nueva?date=2099-11-15&volver=inicio",
    });
  });
  it("follows the draft made from the example, then leaves once published", async () => {
    const [template] = await rows<{ id: string }>(
      `select id from public.meeting_templates where name='Culto dominical'`,
    );
    await w.as(
      U.admin,
      `select public.create_editor_meeting('${org}','{"title":"Culto dominical","date":"2099-11-22","startLocalTime":"18:30","timezone":"America/Argentina/Buenos_Aires"}'::jsonb,'${template!.id}')`,
    );
    const [meeting] = await rows<{ id: string }>(
      `select id from public.meetings where org_id='${org}'`,
    );
    const draft = await card(U.admin);
    expect(draft).toMatchObject({
      date: "2099-11-22",
      time: "18:30",
      isDraft: true,
      action: {
        label: "Seguir armando",
        href: `/cronograma/${meeting!.id}`,
      },
    });
    expect(draft!.steps[2]).toEqual({
      name: "Reunión",
      done: true,
      detail: `6 actividades · ${await count("meeting_required_positions", `meeting_id='${meeting!.id}'`)} puestos`,
    });
    await w.as(
      U.admin,
      `select public.publish_revision('${meeting!.id}',(select draft_revision_id from public.meetings where id='${meeting!.id}'),(select version from public.meetings where id='${meeting!.id}'))`,
    );
    expect(await card(U.admin)).toBeNull();
  });
});
