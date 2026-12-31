import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";
import { expect, test, type Page } from "../helpers/local-browser";
import { tourCard } from "../helpers/tour-card";

async function login(page: Page, email: string) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

function sql(query: string) {
  const db = process.env.E2E_DB_URL!;
  if (!/^postgresql?:\/\/[^@]+@127\.0\.0\.1:54322\/postgres(?:\?.*)?$/.test(db))
    throw Error("Solo fixtures locales");
  return execFileSync(
    "psql",
    [db, "-X", "-q", "-v", "ON_ERROR_STOP=1", "-Atc", query],
    { encoding: "utf8" },
  ).trim();
}
const ADMIN = "e2e-admin@cronounidos.invalid";
const org = () =>
  sql("select id from public.organizations where slug='crono-e2e'");

test("el recorrido acompaña a cargar un equipo y sigue en el equipo abierto", async ({
  page,
}, info) => {
  const suffix = `${info.project.name}-${Date.now()}`;
  sql(
    `insert into public.people(org_id,first_name,last_name) values('${org()}','Aaa ${suffix}','Ficticia');`,
  );
  await login(page, ADMIN);
  await page.goto("/personas?view=equipos");
  await page.getByRole("button", { name: "Mostrame", exact: true }).click();
  const { card, at, next } = tourCard(page, info);

  await at("Recorrido: 1 de 6", "Creá el equipo");
  await expect(next).toHaveCount(0);
  const opener = page.getByRole("button", { name: "Equipo nuevo" });
  await opener.click();
  const sheet = page.locator("dialog[open]");
  await at("Recorrido: 2 de 6", "Ponele nombre y funciones");
  // Escape is the sheet's; back on the list, the tour points at it again.
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(card).toContainText("Recorrido: 1 de 6");
  await opener.click();
  await expect(card).toContainText("Recorrido: 2 de 6");

  // Without a name it does not move on.
  await next.click();
  await expect(card).toContainText("Recorrido: 2 de 6");
  // The notice of the empty field joins its label.
  await sheet.getByLabel(/^Nombre/).fill(`Equipo ${suffix}`);
  await sheet.getByLabel("Funciones (opcional)").fill("Recepción");
  await sheet.getByRole("button", { name: "+ Otra función" }).click();
  await next.click();
  await at("Recorrido: 3 de 6", "Guardalo");
  await expect(next).toHaveCount(0);
  await sheet.getByRole("button", { name: "Crear y sumar personas" }).click();

  await at("Recorrido: 4 de 6", "Elegí a las personas");
  await expect(next).toHaveCount(0);
  await sheet.getByLabel("Buscar").fill(`Aaa ${suffix}`);
  await sheet.getByLabel(`Aaa ${suffix} Ficticia`).check();
  await sheet.getByRole("button", { name: "Agregar 1 persona" }).click();
  await expect(page).toHaveURL(/team=[0-9a-f-]{36}&ok=equipo-creado/);

  await at("Recorrido: 5 de 6", "Sumá a quien falta");
  await next.click();
  await at("Recorrido: 6 de 6", "Nombrá un Responsable");
  await page.getByRole("button", { name: new RegExp(`Aaa ${suffix}`) }).click();
  await expect(
    sheet.getByRole("button", { name: "Hacer responsable" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await card.getByRole("button", { name: "Terminar" }).click();
  await expect(card).toHaveCount(0);

  // Finished: neither the open team nor the list brings it back alone.
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Agregar persona" }),
  ).toBeVisible();
  await expect(card).toHaveCount(0);
  await page.goto("/personas?view=equipos");
  await expect(opener).toBeVisible();
  await expect(page.getByRole("button", { name: "Mostrame" })).toHaveCount(0);
});

test("crear sin personas termina en cuatro pasos, y salir no pierde lo cargado", async ({
  page,
}, info) => {
  const suffix = `${info.project.name}-${Date.now()}`;
  await login(page, ADMIN);
  const { card, at } = tourCard(page, info);
  const sheet = page.locator("dialog[open]");
  await page.goto("/personas?view=equipos&recorrido=1");
  await expect(card).toContainText("Recorrido: 1 de 6");
  await page.getByRole("button", { name: "Equipo nuevo" }).click();
  await sheet.getByLabel("Nombre", { exact: true }).fill(`Solo ${suffix}`);
  await sheet.getByRole("button", { name: "Crear sin personas" }).click();
  await at("Recorrido: 4 de 4", "Sumá a quien falta");
  await card.getByRole("button", { name: "Terminar" }).click();

  await page.goto("/personas?view=equipos&recorrido=1");
  await expect(card).toContainText("Recorrido: 1 de 6");
  await page.getByRole("button", { name: "Equipo nuevo" }).click();
  await sheet.getByLabel("Nombre", { exact: true }).fill(`Salir ${suffix}`);
  await card.getByRole("button", { name: "Salir del recorrido" }).click();
  await expect(card).toHaveCount(0);
  await expect(sheet.getByLabel("Nombre", { exact: true })).toHaveValue(
    `Salir ${suffix}`,
  );
  await sheet.getByRole("button", { name: "Crear sin personas" }).click();
  await expect(page).toHaveURL(/ok=equipo-creado/);
  await expect(
    page.getByRole("button", { name: "Agregar persona" }),
  ).toBeVisible();
  await expect(card).toHaveCount(0);
});

test("el Responsable recorre lo que su reunión tiene, también al asignar", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const orgId = org();
  const suffix = `${info.project.name}-${Date.now()}`;
  const email = `e2e-member-tour-${suffix}@cronounidos.invalid`;
  const options = { auth: { autoRefreshToken: false, persistSession: false } };
  const service = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    options,
  );
  const member = await service.auth.admin.createUser({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
    email_confirm: true,
  });
  expect(member.error).toBeNull();
  const userId = member.data.user!.id;
  const [team, person, role] = sql(
    `insert into public.memberships(org_id,user_id,status) values('${orgId}','${userId}','approved');
update public.profiles set approved_at=now(),profile_completed_at=now() where user_id='${userId}';
insert into public.permission_grants(org_id,subject_user_id,permission) values('${orgId}','${userId}','read_agenda');
with t as (insert into public.teams(org_id,name) values('${orgId}','Guía ${suffix}') returning id),
p as (insert into public.people(org_id,first_name,last_name) values('${orgId}','Lía','Ficticia') returning id),
r as (insert into public.roles(org_id,team_id,name) select '${orgId}',t.id,'Batería' from t returning id),
m as (insert into public.team_memberships(org_id,team_id,person_id) select '${orgId}',t.id,p.id from t,p returning id),
a as (insert into public.area_roles(org_id,user_id,team_id,level) select '${orgId}','${userId}',t.id,'responsible' from t returning team_id)
select t.id,p.id,r.id from t,p,r,m,a;`,
  ).split("|");
  sql(
    `update public.profiles set person_id='${person}',org_id='${orgId}' where user_id='${userId}';`,
  );
  const admin = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    options,
  );
  expect(
    (
      await admin.auth.signInWithPassword({
        email: ADMIN,
        password: process.env.E2E_TEST_PASSWORD!,
      })
    ).error,
  ).toBeNull();
  const metadata = {
    title: `Guía ${suffix}`,
    date: info.project.name === "mobile-auth" ? "2029-11-18" : "2029-11-25",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const created = await admin.rpc("create_editor_meeting", {
    p_org: orgId,
    p_metadata: metadata,
    p_template: null,
  });
  expect(created.error).toBeNull();
  const draft = snapshotSchema.parse(created.data);
  expect(
    (
      await admin.rpc("publish_editor_snapshot", {
        p_meeting: draft.meetingId,
        p_expected_version: draft.version,
        p_metadata: metadata,
        p_blocks: [{ ...emptyBlock("Alabanza"), teamId: team }],
      })
    ).error,
  ).toBeNull();
  // What the app gives a Responsable on naming them.
  sql(
    `insert into public.permission_grants(org_id,subject_user_id,team_id,permission) select '${orgId}','${userId}','${team}',unnest(array['assign','edit_roles','confirm','read_people','read_content']::public.permission_action[]);`,
  );
  // Whoever is going to be asked, besides the Responsable.
  sql(
    `with p as (insert into public.people(org_id,first_name,last_name) values('${orgId}','Eva','Ficticia') returning id) insert into public.team_memberships(org_id,team_id,person_id) select '${orgId}','${team}',id from p;`,
  );
  sql(
    `insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority) values('${orgId}','${draft.meetingId}','${team}','${role}','critical');`,
  );

  await login(page, email);
  const { card, at, next } = tourCard(page, info);
  await page.goto(`/mi-area?meeting=${draft.meetingId}`);
  await page.getByRole("button", { name: "Mostrame", exact: true }).click();
  // Nobody has been asked yet: that step is not there, nor counted.
  await at("Recorrido: 1 de 5", "Mirá qué reunión es");
  const meetingPicker =
    info.project.name === "mobile-auth"
      ? page.locator(".team-change > summary")
      : page.getByRole("combobox", { name: "Reunión", exact: true });
  await expect(meetingPicker).toHaveClass(/driver-active-element/);
  await next.click();
  await at("Recorrido: 2 de 5", "Cubrí los puestos vacíos");
  await next.click();
  await at("Recorrido: 3 de 5", "Anotá las tareas");
  await next.click();
  await at("Recorrido: 4 de 5", "Dejá indicaciones");
  await next.click();
  await at("Recorrido: 5 de 5", "Marcá «Lista»");
  await card.getByRole("button", { name: "Terminar" }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Tareas" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mostrame" })).toHaveCount(0);

  // The post is covered from the step itself, and the tour is still there.
  await page.goto(`/mi-area?meeting=${draft.meetingId}&recorrido=1`);
  await expect(card).toContainText("Recorrido: 1 de 5");
  await next.click();
  await page.getByRole("button", { name: "Asignar", exact: true }).click();
  const sheet = page.locator("dialog[open]");
  await sheet.getByRole("radio", { name: /Eva Ficticia/ }).check();
  await sheet.locator('button[name="ack"]').click();
  await expect(sheet).toHaveCount(0);
  // Covered: the post waits for an answer, and the tour goes on from there.
  await at("Recorrido: 2 de 5", "Mirá quién falta responder");
  await next.click();
  await at("Recorrido: 3 de 5", "Anotá las tareas");
});

/** Inicio saves other things on arriving: ask the base, not the network. */
const answered = (email: string) =>
  expect
    .poll(() =>
      sql(
        `select p.welcomed_at is not null from public.profiles p join auth.users u on u.id=p.user_id where u.email='${email}'`,
      ),
    )
    .toBe("t");

/** A new account, in a new team at that level or in none. */
async function newAccount(
  suffix: string,
  level: "responsible" | "collaborator" | null,
) {
  const orgId = org();
  const email = `e2e-member-welcome-${suffix}@cronounidos.invalid`;
  const service = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const made = await service.auth.admin.createUser({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
    email_confirm: true,
  });
  expect(made.error).toBeNull();
  const userId = made.data.user!.id;
  sql(
    `insert into public.memberships(org_id,user_id,status) values('${orgId}','${userId}','approved');
update public.profiles set approved_at=now(),profile_completed_at=now() where user_id='${userId}';
insert into public.permission_grants(org_id,subject_user_id,permission) values('${orgId}','${userId}','read_agenda');`,
  );
  if (level)
    sql(
      `with t as (insert into public.teams(org_id,name) values('${orgId}','Saludo ${suffix}') returning id) insert into public.area_roles(org_id,user_id,team_id,level) select '${orgId}','${userId}',id,'${level}' from t;`,
    );
  return email;
}

for (const { level, label, title, last } of [
  {
    level: "responsible",
    label: "Responsable",
    title: "Prepará tu equipo",
    last: "Encontrá el resto",
  },
  {
    level: "collaborator",
    label: "Integrante",
    title: "Mirá las reuniones",
    last: "Avisá qué días podés",
  },
] as const)
  test(`la bienvenida muestra el menú, una sola vez por cuenta: ${label}`, async ({
    page,
    browser,
  }, info) => {
    const suffix = `${level}-${info.project.name}-${Date.now()}`;
    const email = await newAccount(suffix, level);
    const mobile = info.project.name === "mobile-auth";
    await login(page, email);
    await expect(
      page.getByText(`Entrás como ${label} de Saludo ${suffix}.`),
    ).toBeVisible();
    await page.screenshot({ path: info.outputPath("oferta.png") });
    const { card, at, next } = tourCard(page, info);
    // Answering reads Inicio again: the tour must outlive it.
    await page.getByRole("button", { name: "Mostrame", exact: true }).click();
    await answered(email);
    await at("Recorrido: 1 de 3", "Respondé en la Bandeja");
    await next.click();
    await at("Recorrido: 2 de 3", title);
    await next.click();
    // The computer has no «Más»: its side menu lists everything.
    await at("Recorrido: 3 de 3", mobile ? last : "Avisá qué días podés");
    await card.getByRole("button", { name: "Terminar" }).click();
    await expect(card).toHaveCount(0);

    // It belongs to the account: another device does not offer it again.
    const other = await browser.newContext({
      baseURL: info.project.use.baseURL,
    });
    const again = await other.newPage();
    await login(again, email);
    await expect(again.getByRole("heading", { level: 1 })).toHaveText("Inicio");
    await expect(again.getByRole("button", { name: "Mostrame" })).toHaveCount(
      0,
    );
    await other.close();
    // And it stays in «Más › Ayuda», a list that only the phone has.
    if (mobile) {
      await page.goto("/mas");
      await page.getByRole("link", { name: "Paso a paso" }).click();
      // Who leads a team has two tours, so the list opens first.
      if (level === "responsible")
        await page.getByRole("link", { name: "Moverte por la app" }).click();
    } else await page.goto("/inicio?recorrido=1");
    await expect(card).toContainText("Recorrido: 1 de 3");
  });

test("«Ahora no» guarda la respuesta, y sin equipo no hay bienvenida", async ({
  page,
  browser,
}, info) => {
  const suffix = `${info.project.name}-${Date.now()}`;
  const offer = page.getByRole("button", { name: "Ahora no" });
  const email = await newAccount(`no-${suffix}`, "collaborator");
  await login(page, email);
  await offer.click();
  await expect(offer).toHaveCount(0);
  await answered(email);
  await expect(page.locator(".tour-card")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inicio");
  await expect(offer).toHaveCount(0);

  const other = await browser.newContext({ baseURL: info.project.use.baseURL });
  const alone = await other.newPage();
  await login(alone, await newAccount(`solo-${suffix}`, null));
  await expect(alone.getByRole("heading", { level: 1 })).toHaveText("Inicio");
  await expect(alone.getByRole("button", { name: "Mostrame" })).toHaveCount(0);
  await other.close();
});
