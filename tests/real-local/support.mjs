import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomUUID, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { localPostgresEnvironment } from "../../scripts/lib/local-postgres.mjs";

export async function world() {
  const work = process.env.AUDIT_STACK_DIR;
  if (
    !work ||
    !/^project_id = "crono-audit-[a-z0-9-]+"$/m.test(
      readFileSync(`${work}/supabase/config.toml`, "utf8"),
    )
  )
    throw Error(
      "Se requiere un stack descartable crono-audit-*, nunca un proyecto vinculado.",
    );
  // Keys stay in memory, not stdout or fixture files.
  let status;
  try {
    status = JSON.parse(
      execFileSync(
        process.env.AUDIT_SUPABASE_BIN || "supabase",
        ["status", "--workdir", work, "-o", "json"],
        {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        },
      ),
    );
  } catch {
    throw Error(
      "No se pudo consultar el stack local; salida del CLI omitida por seguridad.",
    );
  }
  assert.equal(status.API_URL, "http://127.0.0.1:54321");
  const env = localPostgresEnvironment(status.DB_URL);
  const db = new URL(status.DB_URL);
  const sql = (text) =>
    execFileSync(
      process.env.AUDIT_PSQL_BIN || "psql",
      [
        "--no-psqlrc",
        "-h",
        "127.0.0.1",
        "-p",
        "54322",
        "-U",
        decodeURIComponent(db.username),
        "-d",
        "postgres",
        "-v",
        "ON_ERROR_STOP=1",
        "-Atq",
        "-c",
        text,
      ],
      {
        env: { ...env, PGPASSWORD: decodeURIComponent(db.password) },
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      },
    ).trim();
  // Mail claiming is global by design. Require a fresh dedicated queue instead
  // of consuming another fixture's pending jobs on a repeat run.
  assert.equal(
    sql(
      "select count(*) from private.feedback_email_outbox where status in ('pending','retry','processing')",
    ),
    "0",
    "La cola local debe estar limpia antes de crear fixtures; usá un stack descartable nuevo, no borres datos existentes.",
  );
  const make = (key = status.PUBLISHABLE_KEY || status.ANON_KEY) =>
    createClient(status.API_URL, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(15000) }),
      },
    });
  const machine = make(status.SERVICE_ROLE_KEY);
  const tag = randomUUID().slice(0, 8),
    org = randomUUID(),
    other = randomUUID(),
    music = randomUUID(),
    multimedia = randomUUID();
  const names = [
    "admin",
    "prod",
    "reader",
    "musicResp",
    "musicCollab",
    "musicViewer",
    "mmResp",
    "mmCollab",
    "mmViewer",
    "pending",
    "foreign",
  ];
  const password = randomBytes(24).toString("base64url");
  const users = {};
  for (const name of names) {
    const email = `reg-${tag}-${name.toLowerCase()}@cronounidos.invalid`;
    const { data, error } = await machine.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    assert.equal(error, null, `create synthetic ${name}`);
    users[name] = {
      id: data.user.id,
      person: randomUUID(),
      client: make(),
      email,
    };
  }
  sql(`begin;
    insert into public.organizations(id,name,slug) values('${org}','Regresion ficticia','reg-${tag}'),('${other}','Otra ficticia','reg-other-${tag}');
    insert into public.teams(id,org_id,name) values('${music}','${org}','Música'),('${multimedia}','${org}','Multimedia');
    ${names
      .map((name) => {
        const u = users[name],
          o = name === "foreign" ? other : org;
        return `
      update public.profiles set approved_at=${name === "pending" ? "null" : "now()"} where user_id='${u.id}';
      insert into public.memberships(org_id,user_id,status) values('${o}','${u.id}','${name === "pending" ? "pending" : "approved"}');
      insert into public.people(id,org_id,first_name,last_name) values('${u.person}','${o}','Persona','Ficticia');`;
      })
      .join("\n")}
    insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${users.admin.id}','administer'),('${other}','${users.foreign.id}','administer'),('${org}','${users.reader.id}','read_agenda');commit;`);
  for (const u of Object.values(users))
    assert.equal(
      (await u.client.auth.signInWithPassword({ email: u.email, password }))
        .error,
      null,
    );
  const rpc = async (name, fn, args) => {
    const { data, error } = await users[name].client.rpc(fn, args);
    assert.equal(error, null, `${fn}: ${error?.code ?? ""}`);
    return data;
  };
  for (const name of names.filter((n) => !["pending", "foreign"].includes(n))) {
    const team = name.startsWith("music")
      ? music
      : name.startsWith("mm")
        ? multimedia
        : null;
    const level = name.endsWith("Resp")
      ? "responsible"
      : name.endsWith("Collab")
        ? "collaborator"
        : "viewer";
    await rpc("admin", "save_member_access", {
      p_org: org,
      p_user: users[name].id,
      p_person: users[name].person,
      p_special: name === "prod" ? "production" : null,
      p_areas: team ? [{ team, level }] : [],
    });
  }
  const denied = async (name, fn, args) => {
    const r = await (name === "anon" ? make() : users[name].client).rpc(
      fn,
      args,
    );
    assert.ok(r.error && r.data === null, `must reject ${name}/${fn}`);
    assert.ok(
      ["P0001", "42501", "28000", "40001"].includes(r.error.code),
      `must reject by a business/access rule, not by an invalid harness signature: ${name}/${fn}/${r.error.code}`,
    );
  };
  return {
    org,
    other,
    music,
    multimedia,
    users,
    sql,
    machine,
    make,
    rpc,
    denied,
    tag,
    close: async () => {
      for (const u of Object.values(users)) {
        await u.client.removeAllChannels();
        await u.client.auth.signOut({ scope: "local" });
      }
      await machine.removeAllChannels();
    },
  };
}
export function block(name, extras = {}) {
  return {
    id: null,
    clientKey: randomUUID(),
    blockTypeId: null,
    teamId: null,
    name,
    durationSeconds: 60,
    visibility: "public",
    notes: "Nota privada ficticia",
    liveNote: "Solo operador ficticio",
    fieldSchema: [],
    customFields: {},
    songIds: [],
    songKeys: {},
    announcementIds: [],
    messageIds: [],
    resourceIds: [],
    responsibles: [],
    guests: [],
    parts: [],
    subactivities: [],
    ...extras,
  };
}
export async function waitUntil(check, timeout = 80000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw Error(
    "La condición de regresión local no se cumplió dentro del límite.",
  );
}
