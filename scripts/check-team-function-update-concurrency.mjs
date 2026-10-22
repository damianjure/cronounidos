// Local PostgreSQL integration check, not PGlite and never a linked project.
import { spawn, execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { localPostgresEnvironment } from "./lib/local-postgres.mjs";
const db = process.env.E2E_DB_URL;
const env = localPostgresEnvironment(db);
const org = randomUUID(),
  team = randomUUID(),
  other = randomUUID(),
  person = randomUUID(),
  role = randomUUID(),
  actor = randomUUID();
const sql = (statement) => {
  try {
    return execFileSync(
      "psql",
      ["--no-psqlrc", db, "-v", "ON_ERROR_STOP=1", "-Atq", "-c", statement],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env },
    );
  } catch {
    throw new Error(
      "Falló una consulta de prueba local; no se muestran credenciales.",
    );
  }
};
const insert = `insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${team}','${person}','${role}')`;
const move = `update public.roles set team_id='${other}' where id='${role}'`;
async function race(first, second, expected) {
  const holder = spawn(
    "psql",
    ["--no-psqlrc", db, "-v", "ON_ERROR_STOP=1", "-Atq"],
    { stdio: ["pipe", "pipe", "pipe"], env },
  );
  let output = "";
  let readyResolve, readyReject;
  const ready = new Promise((resolve, reject) => {
    readyResolve = resolve;
    readyReject = reject;
  });
  holder.stdout.on("data", (chunk) => {
    output += chunk;
    if (output.includes("held")) readyResolve();
  });
  holder.stderr.resume();
  const done = new Promise((resolve) => {
    holder.on("error", () => {
      readyReject(new Error("No se pudo iniciar la conexión de prueba local."));
    });
    holder.on("close", (code) => {
      if (!output.includes("held"))
        readyReject(new Error("La primera conexión no obtuvo el bloqueo."));
      resolve(code);
    });
  });
  holder.stdin.end(
    `set statement_timeout='10s';set lock_timeout='8s';\nbegin;\n${first};\nselect 'held';\nselect pg_sleep(1.5);\ncommit;\n`,
  );
  try {
    await ready;
    const start = Date.now();
    const contender = spawn(
      "psql",
      [
        "--no-psqlrc",
        db,
        "-v",
        "ON_ERROR_STOP=1",
        "-Atq",
        "-c",
        `set statement_timeout='10s';set lock_timeout='8s';${second}`,
      ],
      { stdio: ["ignore", "pipe", "pipe"], env },
    );
    let error = "";
    contender.stderr.on("data", (chunk) => {
      error += chunk;
    });
    const code = await new Promise((resolve, reject) => {
      contender.on("error", () =>
        reject(new Error("No se pudo iniciar la segunda conexión local.")),
      );
      contender.on("close", resolve);
    });
    assert.equal(
      await done,
      0,
      "La primera conexión no confirmó la transacción.",
    );
    if (expected)
      assert.notEqual(code, 0, "El cambio incompatible no debe confirmarse.");
    else assert.equal(code, 0, "El cambio serializado debe confirmar.");
    assert.ok(
      !expected || expected.test(error),
      "Se esperaba rechazo por integridad; diagnóstico privado omitido.",
    );
    assert.ok(
      Date.now() - start >= 900,
      "La segunda conexión debe esperar el bloqueo del rol.",
    );
  } finally {
    if (holder.exitCode === null) holder.kill("SIGTERM");
    await done;
  }
}
try {
  sql(`begin;insert into public.organizations(id,name,slug) values('${org}','Concurrencia DEMO','concurrency-${org}');
    insert into public.teams(id,org_id,name) values('${team}','${org}','Demo A'),('${other}','${org}','Demo B');
    insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Persona','Ficticia');
    insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${person}');
    insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Función DEMO');commit;`);

  sql(`insert into auth.users(id,email) values('${actor}','concurrency-${actor}@example.invalid');
    update public.profiles set approved_at=now() where user_id='${actor}';
    insert into public.memberships(org_id,user_id,status) values('${org}','${actor}','approved');
    insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${actor}','administer');`);
  const remove = `delete from public.team_member_roles where org_id='${org}'`;
  const setter = `set role authenticated;select set_config('request.jwt.claim.sub','${actor}',false);
    select public.set_person_team_functions('${org}','${team}','${person}',array['${role}'::uuid],array[]::uuid[])`;
  sql(insert);
  await race(remove, setter, /Functions changed/);
  assert.equal(
    sql(
      `select count(*) from public.team_member_roles where org_id='${org}'`,
    ).trim(),
    "0",
  );
  sql(insert);
  await race(setter, remove, null);
  assert.equal(
    sql(
      `select count(*) from public.team_member_roles where org_id='${org}'`,
    ).trim(),
    "0",
  );
  console.log(
    "PASS: DELETE directo→RPC stale reject y RPC→DELETE serializado; dos conexiones PostgreSQL READ COMMITTED.",
  );
} finally {
  sql(
    `begin;delete from public.team_member_roles where org_id='${org}';delete from public.team_memberships where org_id='${org}';delete from public.roles where org_id='${org}';delete from public.people where org_id='${org}';delete from public.teams where org_id='${org}';delete from public.permission_grants where org_id='${org}';delete from public.memberships where org_id='${org}';delete from public.organizations where id='${org}';delete from auth.users where id='${actor}';commit;`,
  );
}
