import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "../helpers/local-browser";

// «Invitar a varios» (29/12/2026): load the list, invite everybody in one go and
// share the links of whoever has no email. Fictitious people, local Supabase.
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
const uuid = (text: string) => text.match(/[0-9a-f-]{36}/)![0];
const org = () =>
  sql("select id from public.organizations where slug='crono-e2e'");

async function login(page: Page, email: string) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}
/** The share sheet of the phone: keeps what it was asked to share. */
const fakeShareSheet = (page: Page) =>
  page.addInitScript(() => {
    const shared: ShareData[] = [];
    Object.assign(window, { shared });
    navigator.share = async (data) => void shared.push(data!);
  });
const shared = (page: Page) =>
  page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared);
const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test("Admin carga una lista con correos, invita a todos y comparte los enlaces", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const suffix = `${info.project.name.replace(/\W/g, "")}${Date.now()}`;
  const team = `Coro ${suffix}`;
  const teamId = uuid(
    sql(
      `insert into public.teams(org_id,name) values('${org()}','${team}') returning id`,
    ),
  );
  const mail = `e2e-ana-${suffix}@cronounidos.invalid`;
  await fakeShareSheet(page);
  await login(page, "e2e-admin@cronounidos.invalid");
  await page.goto("/personas/cargar");
  await page
    .getByLabel("Una por línea: nombre, apellido y correo (opcional)")
    .fill(
      `Ana R${suffix} ${mail}\nBeto R${suffix} e2e-beto-${suffix}@cronounidos.invalid\nElena V${suffix}\nFabián M${suffix}\nGabriela T${suffix}`,
    );
  await page.getByLabel("Equipo (opcional)").selectOption(teamId);
  await page.screenshot({ path: info.outputPath("1-cargar.png") });
  await page.getByRole("button", { name: "Revisar", exact: true }).click();
  await page.getByRole("button", { name: "Cargar 5 personas" }).click();

  await expect(page).toHaveURL(/\/personas\/invitar\?/);
  await expect(page.getByText("Se cargaron 5 personas")).toBeVisible();
  await expect(
    page.getByText(`Entran como Integrantes de ${team}.`),
  ).toBeVisible();
  const byMail = page.getByRole("region", { name: /Por correo/ });
  const byLink = page.getByRole("region", { name: /Con enlace/ });
  await expect(byMail.getByRole("listitem")).toHaveCount(2);
  await expect(byMail).toContainText(mail);
  await expect(byLink.getByRole("listitem")).toHaveCount(3);
  expect(await fits(page)).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: info.outputPath("2-invitar.png"),
    fullPage: true,
  });

  // «Quitar» leaves them out of the invitation, not out of the team.
  await page
    .getByRole("button", { name: `Quitar a Gabriela T${suffix}` })
    .click();
  // Somebody else invites Beto meanwhile: his email fails, the others go out.
  sql(`insert into public.directory_access_requests(org_id,person_id,email,area_levels,status,created_by,invited_at,expires_at)
select org_id,id,'e2e-beto-${suffix}@cronounidos.invalid','[{"team":"${teamId}","level":"collaborator"}]','pending',(select id from auth.users where email='e2e-admin@cronounidos.invalid'),now(),now()+interval '30 days' from public.people where first_name='Beto' and last_name='R${suffix}'`);
  await page.getByRole("button", { name: "Invitar a 4 personas" }).click();
  const result = page.locator(".bulk-review > .notice");
  await expect(result).toContainText("Se envió 1 correo");
  await expect(result).toContainText("Falta compartir 2 enlaces.");
  await expect(result).toContainText("1 persona quedó sin invitar.");
  await expect(page.getByRole("region", { name: /Sin invitar/ })).toContainText(
    "Esa persona ya tiene una invitación en curso.",
  );
  // Nothing exists until somebody wants to share it.
  const links = () =>
    sql(
      `select count(*) from public.member_invite_links where team_id='${teamId}'`,
    );
  expect(links()).toBe("0");
  await page
    .getByRole("button", { name: `Compartir el enlace de Elena V${suffix}` })
    .click();
  await expect(page.getByText("Compartido", { exact: true })).toHaveCount(1);
  await expect(page.getByRole("region", { name: /Enlaces/ })).toContainText(
    "1 de 2",
  );
  expect(links()).toBe("1");
  const [message] = await shared(page);
  expect(message!.text).toMatch(
    new RegExp(
      `^¡Hola, Elena!\\nTe invito a sumarte a \\*${team}\\* en Crono US\\.\\n\\nEntrá con este enlace\\. Es solo para vos y sirve una vez:\\nhttp\\S+$`,
    ),
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: info.outputPath("3-despues.png"),
    fullPage: true,
  });

  // Whoever was not invited is still waiting there; the others are not.
  await page.goto(`/personas/invitar?equipo=${teamId}`);
  const rows = page.getByRole("main").getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Fabián");
  await expect(rows.nth(1)).toContainText("Gabriela");
  expect(
    sql(
      `select count(*) from public.team_memberships where team_id='${teamId}'`,
    ),
  ).toBe("5");
});

// Who does not get here is in tests/integration/invitar-varios.test.ts.
test("Responsable invita desde su equipo, sin hoja de compartir", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const orgId = org();
  const suffix = `${info.project.name.replace(/\W/g, "")}${Date.now()}`;
  const teamId = uuid(
    sql(
      `insert into public.teams(org_id,name) values('${orgId}','Banda ${suffix}') returning id`,
    ),
  );
  const service = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const admin = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  await admin.auth.signInWithPassword({
    email: "e2e-admin@cronounidos.invalid",
    password: process.env.E2E_TEST_PASSWORD!,
  });
  const account = async (level: "responsible") => {
    const email = `e2e-${level}-${suffix}@cronounidos.invalid`;
    const made = await service.auth.admin.createUser({
      email,
      password: process.env.E2E_TEST_PASSWORD!,
      email_confirm: true,
    });
    const userId = made.data.user!.id;
    sql(`insert into public.memberships(org_id,user_id,status) values('${orgId}','${userId}','approved');
update public.profiles set approved_at=now(),profile_completed_at=now() where user_id='${userId}';`);
    const saved = await admin.rpc("save_member_access", {
      p_org: orgId,
      p_user: userId,
      p_person: null,
      p_special: null,
      p_areas: [{ team: teamId, level }],
    });
    expect(saved.error).toBeNull();
    return email;
  };
  const responsible = await account("responsible");
  sql(`with p as (insert into public.people(org_id,first_name,last_name) values
 ('${orgId}','Nora','Ficticia'),('${orgId}','Tomás','Ficticio') returning id)
insert into public.team_memberships(org_id,team_id,person_id) select '${orgId}','${teamId}',id from p;`);

  await login(page, responsible);
  await page.goto(`/mi-area/equipo?area=${teamId}`);
  await page.getByRole("link", { name: "Invitar a varios" }).click();
  await expect(
    page.getByRole("region", { name: /Con enlace/ }).getByRole("listitem"),
  ).toHaveCount(2);
  expect(await fits(page)).toBe(true);
  await page.screenshot({
    path: info.outputPath("4-responsable.png"),
    fullPage: true,
  });
  // Without a share sheet the message stays on screen to be copied.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
  });
  await page.getByRole("button", { name: "Invitar a 2 personas" }).click();
  await page
    .getByRole("button", { name: /Compartir el enlace de Nora/ })
    .click();
  await expect(
    page.getByRole("button", { name: "Copiar mensaje" }),
  ).toBeVisible();
  expect(await fits(page)).toBe(true);
  await page.screenshot({
    path: info.outputPath("5-sin-hoja.png"),
    fullPage: true,
  });
});
