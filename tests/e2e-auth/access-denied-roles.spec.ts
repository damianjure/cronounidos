import { test, expect, type Page } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { localPostgresEnvironment } from "../../scripts/lib/local-postgres.mjs";

const adminEmail = "e2e-admin@cronounidos.invalid";
const options = { auth: { persistSession: false, autoRefreshToken: false } };
type RoleCase = {
  label: "Consulta" | "Integrante";
  special: "consulta" | null;
  collaboratorArea: boolean;
};

function localSql(sql: string) {
  const url = process.env.E2E_SUPABASE_URL!;
  const db = process.env.E2E_DB_URL!;
  if (
    url !== "http://127.0.0.1:54321" ||
    !/^postgresql?:\/\/(?:postgres(?::[^@]+)?@)?127\.0\.0\.1:54322\/postgres(?:\?.*)?$/.test(
      db,
    )
  )
    throw new Error("La matriz de roles solo puede tocar Supabase local.");
  execFileSync(
    "psql",
    ["--no-psqlrc", db, "-v", "ON_ERROR_STOP=1", "-q", "-c", sql],
    { stdio: "pipe", env: localPostgresEnvironment(db) },
  );
}

async function login(page: Page, email: string, password: string) {
  await page.context().clearCookies();
  await page.goto("/ingresar");
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload();
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page.getByRole("textbox", { name: "Contraseña" }).fill(password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

async function assertRoleDenied(page: Page, role: RoleCase) {
  const url = process.env.E2E_SUPABASE_URL!;
  const password = process.env.E2E_TEST_PASSWORD!;
  const admin = createClient(url, process.env.E2E_PUBLISHABLE_KEY!, options);
  const adminAuth = await admin.auth.signInWithPassword({
    email: adminEmail,
    password,
  });
  expect(adminAuth.error).toBeNull();
  const membership = await admin
    .from("memberships")
    .select("org_id")
    .eq("user_id", adminAuth.data.user!.id)
    .single();
  expect(membership.error).toBeNull();
  const orgId = membership.data!.org_id as string;
  const service = createClient(url, process.env.E2E_SERVICE_ROLE_KEY!, options);
  const email = `e2e-role-${role.special ?? "collabora"}-${randomUUID()}@cronounidos.invalid`;
  const created = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: `${role.label} E2E` },
  });
  expect(created.error).toBeNull();
  const userId = created.data.user!.id;
  const teamId = role.collaboratorArea ? randomUUID() : null;
  const suffix = randomUUID();
  try {
    localSql(`begin;
insert into public.memberships(org_id,user_id,status)
  values('${orgId}'::uuid,'${userId}'::uuid,'approved');
update public.profiles set approved_at=now(),profile_completed_at=now() where user_id='${userId}'::uuid;
${teamId ? `insert into public.teams(id,org_id,name) values('${teamId}'::uuid,'${orgId}'::uuid,'E2E Integrante ${suffix}');` : ""}
commit;`);
    const assigned = await admin.rpc("save_member_access", {
      p_org: orgId,
      p_user: userId,
      p_person: null,
      p_special: role.special,
      p_areas: teamId ? [{ team: teamId, level: "collaborator" }] : [],
    });
    expect(assigned.error).toBeNull();

    const account = createClient(
      url,
      process.env.E2E_PUBLISHABLE_KEY!,
      options,
    );
    const signedIn = await account.auth.signInWithPassword({ email, password });
    expect(signedIn.error).toBeNull();
    const permission = await account.rpc("has_permission", {
      p_org: orgId,
      p_permission: "administer",
      p_team: null,
    });
    expect(permission).toMatchObject({ data: false, error: null });

    await login(page, email, password);
    await page.goto("/administracion/reportes");
    // Desde el 04/11/2026 toda página sin permiso responde el mismo 404
    // (no revela que la ruta existe): ver docs/STATUS.md, slice 2.
    await expect(
      page.getByRole("heading", { name: "No encontramos esta página" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Revisá el enlace o consultá con administración si necesitás acceso.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Volver al inicio", exact: true }),
    ).toHaveAttribute("href", "/");
  } finally {
    const ids = `array['${userId}'::uuid]::uuid[]`;
    localSql(`begin;
delete from public.permission_grants where org_id='${orgId}'::uuid and subject_user_id=any(${ids});
delete from public.memberships where org_id='${orgId}'::uuid and user_id=any(${ids});
${
  teamId
    ? `delete from public.team_memberships where org_id='${orgId}'::uuid and team_id='${teamId}'::uuid;
delete from public.teams where org_id='${orgId}'::uuid and id='${teamId}'::uuid;`
    : ""
}
commit;`);
    const removed = await service.auth.admin.deleteUser(userId);
    expect(removed.error).toBeNull();
    await page.context().clearCookies();
  }
}

test("Consulta recibe el 404 unificado al abrir Administración", async ({
  page,
}) => {
  await assertRoleDenied(page, {
    label: "Consulta",
    special: "consulta",
    collaboratorArea: false,
  });
});

// El rol especial «Producción» ya no existe (20261215090000 lo retira del
// check de special_roles y el paquete lo derivan los niveles de Programa), así
// que su caso se retiró con él. Si vuelve a hacer falta cubrir «alguien sin
// Administración», el equivalente hoy es un Integrante de Programa.
test("Integrante recibe el 404 unificado al abrir Administración", async ({
  page,
}) => {
  await assertRoleDenied(page, {
    label: "Integrante",
    special: null,
    collaboratorArea: true,
  });
});
