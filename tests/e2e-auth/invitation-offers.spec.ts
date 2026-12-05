import { test, expect, type Page } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";

// E16: invitar a dos equipos, aceptar uno y que Administración cancele el otro.
// Las ofertas se siembran por SQL local (la invitación por correo no se prueba
// acá); lo que se prueba es lo que ve y puede hacer la persona invitada.
async function login(page: Page, email: string) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page.getByRole("button", { name: "Continuar con mi correo" }).click();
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

test("invitación a dos equipos: acepta uno y Administración cancela el otro", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const orgId = sql(
    "select id from public.organizations where slug='crono-e2e'",
  );
  const suffix = `${info.project.name}-${Date.now()}`;
  const email = `e2e-member-oferta-${suffix}@cronounidos.invalid`;
  const service = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const created = await service.auth.admin.createUser({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
    email_confirm: true,
  });
  expect(created.error).toBeNull();
  const userId = created.data.user!.id;
  const [teamA, teamB, requestId] = sql(`
    insert into public.memberships(org_id,user_id,status) values('${orgId}','${userId}','approved');
    update public.profiles set approved_at=now(), profile_completed_at=now() where user_id='${userId}';
    with p as (insert into public.people(org_id,first_name,last_name) values('${orgId}','Olga','Oferta ${suffix}') returning id),
    a as (insert into public.teams(org_id,name) values('${orgId}','Equipo Uno ${suffix}') returning id),
    b as (insert into public.teams(org_id,name) values('${orgId}','Equipo Dos ${suffix}') returning id),
    r as (insert into public.directory_access_requests(org_id,person_id,email,special_role,area_levels,created_by,status,user_id,invited_at,expires_at)
      select '${orgId}',p.id,'${email}',null,
        jsonb_build_array(jsonb_build_object('team',a.id,'level','collaborator'),jsonb_build_object('team',b.id,'level','responsible')),
        (select id from auth.users where email='e2e-admin@cronounidos.invalid'),'pending','${userId}',now(),now() + interval '30 days'
        from p,a,b returning id)
    select a.id||','||b.id||','||r.id from a,b,r;`).split(",");
  sql(`select private.create_offers_for_request('${requestId}')`);

  await login(page, email);
  await expect(
    page.getByRole("heading", { name: "Tenés 2 invitaciones" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: new RegExp(`a Equipo Uno ${suffix}`) }),
  ).toBeVisible();
  await expect(page.getByText("Como Integrante").first()).toBeVisible();
  await expect(
    page.getByRole("heading", { name: new RegExp(`a Equipo Dos ${suffix}`) }),
  ).toBeVisible();
  await expect(page.getByText("Como Responsable").first()).toBeVisible();
  // Until accepted, no access: nothing was granted by being invited.
  expect(
    sql(
      `select count(*) from public.area_roles where user_id='${userId}' and team_id in ('${teamA}','${teamB}')`,
    ),
  ).toBe("0");

  // Accept the first team only.
  await page
    .getByRole("listitem")
    .filter({ hasText: `Equipo Uno ${suffix}` })
    .getByRole("button", { name: "Aceptar" })
    .click();
  await page.getByRole("button", { name: "Sí, confirmo", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio\?oferta=aceptada$/);
  expect(
    sql(
      `select level from public.area_roles where user_id='${userId}' and team_id='${teamA}'`,
    ),
  ).toBe("collaborator");
  expect(
    sql(
      `select count(*) from public.area_roles where user_id='${userId}' and team_id='${teamB}'`,
    ),
  ).toBe("0");
  await expect(
    page.getByRole("heading", { name: "Tenés una invitación" }),
  ).toBeVisible();

  // Administración cancels the other offer.
  const admin = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  expect(
    (
      await admin.auth.signInWithPassword({
        email: "e2e-admin@cronounidos.invalid",
        password: process.env.E2E_TEST_PASSWORD!,
      })
    ).error,
  ).toBeNull();
  const offerB = sql(
    `select id from public.invitation_team_offers where request_id='${requestId}' and team_id='${teamB}'`,
  );
  const cancelled = await admin.rpc("cancel_invitation_offer", {
    p_offer: offerB,
  });
  expect(cancelled.error).toBeNull();
  expect(cancelled.data).toBe(true);

  await page.goto("/inicio");
  await expect(
    page.getByRole("heading", { name: /Tenés (una|\d+) invitaci/ }),
  ).toHaveCount(0);
  expect(
    sql(
      `select count(*) from public.area_roles where user_id='${userId}' and team_id='${teamB}'`,
    ),
  ).toBe("0");
  expect(
    sql(
      `select string_agg(status, ',' order by status) from public.invitation_team_offers where request_id='${requestId}'`,
    ),
  ).toBe("accepted,cancelled");
});
