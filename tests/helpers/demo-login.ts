import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { expect, type BrowserContext, type Page } from "@playwright/test";

// /demo/* answers 404 without a session (decision A-08), so the demo specs run
// in the authenticated suite: one fictitious approved member per browser context.
const signedIn = new WeakSet<BrowserContext>();

function sql(query: string) {
  const db = process.env.E2E_DB_URL!;
  if (!/^postgresql?:\/\/[^@]+@127\.0\.0\.1:54322\/postgres(?:\?.*)?$/.test(db))
    throw Error("Solo fixtures locales");
  return execFileSync(
    "psql",
    [db, "-X", "-v", "ON_ERROR_STOP=1", "-Atc", query],
    { encoding: "utf8" },
  ).trim();
}

async function signIn(page: Page) {
  const service = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const email = `e2e-demo-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}@cronounidos.invalid`;
  const created = await service.auth.admin.createUser({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
    email_confirm: true,
  });
  expect(created.error).toBeNull();
  const userId = created.data.user!.id;
  const orgId = sql(
    "select id from public.organizations where slug='crono-e2e'",
  );
  sql(`insert into public.memberships(org_id,user_id,status) values('${orgId}','${userId}','approved');
update public.profiles set approved_at=now(),profile_completed_at=now() where user_id='${userId}';`);
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  // The login is in two steps: the e-mail first, then the password.
  await page.getByRole("button", { name: "Continuar con mi correo" }).click();
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

export async function demoGoto(page: Page, path: string) {
  const context = page.context();
  if (!signedIn.has(context)) {
    await signIn(page);
    signedIn.add(context);
  }
  await page.goto(path);
}
