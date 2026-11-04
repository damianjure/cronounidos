// Crea una cuenta ficticia por rol en el Supabase LOCAL y las aprueba con la misma
// función que usa Administración (save_member_access). Sirve para probar cada pantalla
// con cada rol. Nunca apunta a un proyecto remoto: aborta si la API no es 127.0.0.1:54321.
//
// Uso (con el stack local ya iniciado y `supabase db reset --local` hecho):
//   node scripts/fixtures/local-roles.mjs
// Opcional: SUPABASE_WORKDIR=<carpeta con supabase/config.toml> si el stack local usa otro
// directorio de trabajo; ROLE_CREDS_FILE=<ruta> para elegir dónde se guardan las claves.
//
// Las contraseñas se generan al azar, se guardan en un archivo con permisos 600 fuera del
// repositorio y no se imprimen. Los correos usan el dominio reservado .invalid.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { createClient } = require("@supabase/supabase-js");

const ORG = "10000000-0000-4000-8000-000000000001"; // organización ficticia de supabase/seed.sql
const TEAM = "10000000-0000-4000-8000-000000000201"; // equipo «Media» de la seed
const DOMAIN = "cronounidos.invalid";

const workdir = process.env.SUPABASE_WORKDIR;
const status = JSON.parse(
  execFileSync(
    "supabase",
    ["status", "-o", "json", ...(workdir ? ["--workdir", workdir] : [])],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  ),
);
if (!/^http:\/\/127\.0\.0\.1:54321\/?$/.test(status.API_URL))
  throw new Error("La API no es la local (127.0.0.1:54321). No se crea nada.");

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(status.API_URL, status.SERVICE_ROLE_KEY, opts);
const password = () => randomBytes(18).toString("base64url") + "aA1!";

async function ensureUser(key) {
  const email = `rol-${key}@${DOMAIN}`;
  const pw = password();
  const created = await service.auth.admin.createUser({
    email,
    password: pw,
    email_confirm: true,
    user_metadata: { display_name: `Rol ${key}` },
  });
  if (!created.error) return { id: created.data.user.id, email, password: pw };
  const list = await service.auth.admin.listUsers({ perPage: 200 });
  const found = list.data?.users.find((u) => u.email === email);
  if (!found)
    throw new Error(`No se pudo crear ${email}: ${created.error.message}`);
  const updated = await service.auth.admin.updateUserById(found.id, {
    password: pw,
  });
  if (updated.error) throw new Error(updated.error.message);
  return { id: found.id, email, password: pw };
}

const must = (label, { error }) => {
  if (error) throw new Error(`${label}: ${error.message}`);
};

// 1. Admin ficticio, con las mismas filas que crea el arranque confiable del primer admin.
const admin = await ensureUser("admin");
must(
  "perfil",
  await service
    .from("profiles")
    .update({ approved_at: new Date().toISOString() })
    .eq("user_id", admin.id),
);
must(
  "membresía",
  await service
    .from("memberships")
    .upsert(
      { org_id: ORG, user_id: admin.id, status: "approved" },
      { onConflict: "org_id,user_id" },
    ),
);
const hasGrant = await service
  .from("permission_grants")
  .select("subject_user_id")
  .eq("org_id", ORG)
  .eq("subject_user_id", admin.id)
  .eq("permission", "administer");
must("permiso", hasGrant);
if (!hasGrant.data?.length)
  must(
    "permiso",
    await service.from("permission_grants").insert({
      org_id: ORG,
      subject_user_id: admin.id,
      permission: "administer",
    }),
  );
must(
  "rol especial",
  await service
    .from("special_roles")
    .upsert(
      { org_id: ORG, user_id: admin.id, role: "admin" },
      { onConflict: "org_id,user_id" },
    ),
);

// 2. El resto de los roles pasan por save_member_access, como en Administración.
const asAdmin = createClient(
  status.API_URL,
  status.PUBLISHABLE_KEY ?? status.ANON_KEY,
  opts,
);
must(
  "ingreso admin",
  await asAdmin.auth.signInWithPassword({
    email: admin.email,
    password: admin.password,
  }),
);

const roles = [
  { key: "pendiente", approve: false },
  { key: "consulta", special: "consulta", areas: [] },
  { key: "solo-ve", special: null, areas: [{ team: TEAM, level: "viewer" }] },
  {
    key: "colabora",
    special: null,
    areas: [{ team: TEAM, level: "collaborator" }],
  },
  {
    key: "responsable",
    special: null,
    areas: [{ team: TEAM, level: "responsible" }],
  },
  { key: "produccion", special: "production", areas: [] },
];
const creds = { admin: { email: admin.email, password: admin.password } };
for (const r of roles) {
  const u = await ensureUser(r.key);
  must(
    "membresía",
    await service
      .from("memberships")
      .upsert(
        { org_id: ORG, user_id: u.id, status: "pending" },
        { onConflict: "org_id,user_id", ignoreDuplicates: true },
      ),
  );
  if (r.approve !== false)
    must(
      `acceso ${r.key}`,
      await asAdmin.rpc("save_member_access", {
        p_org: ORG,
        p_user: u.id,
        p_person: null,
        p_special: r.special ?? null,
        p_areas: r.areas,
      }),
    );
  creds[r.key] = { email: u.email, password: u.password };
}

const out =
  process.env.ROLE_CREDS_FILE || join(tmpdir(), "crono-role-creds.json");
writeFileSync(out, JSON.stringify(creds, null, 1), { mode: 0o600 });
chmodSync(out, 0o600);
console.log(`Cuentas listas: ${Object.keys(creds).join(", ")}`);
console.log(`Claves guardadas en: ${out} (no se imprimen)`);
