import { test, expect, type Page } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";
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
    [db, "-X", "-v", "ON_ERROR_STOP=1", "-Atc", query],
    { encoding: "utf8" },
  ).trim();
}
const uuid = (text: string) => text.match(/[0-9a-f-]{36}/g)!;
test("disponibilidad: la persona marca días y planificación asigna solo con motivo", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(120000);
  const orgId = sql(
    "select id from public.organizations where slug='crono-e2e'",
  );
  const suffix = `${info.project.name}-${Date.now()}`;
  const email = `e2e-member-disp-${suffix}@cronounidos.invalid`;
  const service = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const member = await service.auth.admin.createUser({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
    email_confirm: true,
  });
  expect(member.error).toBeNull();
  const userId = member.data.user!.id;
  const [personId, teamId, roleId] = uuid(
    sql(`insert into public.memberships(org_id,user_id,status) values('${orgId}','${userId}','approved');
update public.profiles set approved_at=now(),profile_completed_at=now() where user_id='${userId}';
with p as (insert into public.people(org_id,first_name,last_name) values('${orgId}','Disponible','Ficticia ${suffix}') returning id),
t as (insert into public.teams(org_id,name) values('${orgId}','Equipo disp ${suffix}') returning id),
r as (insert into public.roles(org_id,team_id,name) select '${orgId}',t.id,'Rol disp ${suffix}' from t returning id),
m as (insert into public.team_memberships(org_id,team_id,person_id) select '${orgId}',t.id,p.id from t,p returning person_id)
select p.id||','||t.id||','||r.id from p,t,r,m;`),
  );
  sql(
    `update public.profiles set person_id='${personId}',org_id='${orgId}' where user_id='${userId}';`,
  );
  const day = "2029-12-16";

  await login(page, email);
  await page.goto("/mi-servicio");
  // On a computer both parts of «Mi servicio» are side by side, without tabs.
  if (info.project.name.startsWith("mobile"))
    await page
      .getByRole("navigation", { name: "Mi servicio" })
      .getByRole("link", { name: "Disponibilidad" })
      .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Mi servicio",
  );
  // One tap «puedo», two taps «no puedo», sent together.
  const pills = page.getByRole("button", {
    name: /: (sin avisar|puedo|no puedo)$/,
  });
  await pills.nth(1).click();
  await pills.nth(2).click();
  await pills.nth(2).click();
  // On a computer the days are a month calendar with a plain «Guardar».
  await page
    .getByRole("button", {
      name: info.project.name.startsWith("desktop")
        ? "Guardar"
        : "Avisar: 1 puedo · 1 no puedo",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Avisado. Coordinación ya" }),
  ).toBeAttached();
  expect(
    sql(
      `select (select count(*) from private.person_offered_days where person_id='${personId}')||'-'||(select count(*) from public.person_unavailability where person_id='${personId}')`,
    ),
  ).toBe("1-1");
  // A trip is the folded secondary form under the list.
  await page.getByText("Vacaciones o viaje", { exact: true }).click();
  const range = page.locator("details.day-answers-trip");
  await range.getByLabel("Desde").fill(day);
  await range.getByLabel("Nota (opcional)").fill("Viaje familiar");
  await range
    .getByRole("button", { name: "Avisar estas fechas", exact: true })
    .click();
  await expect(page.getByText("Días guardados")).toBeVisible();
  await expect(page.getByText("16 de diciembre de 2029")).toBeVisible();
  await expect(page.getByText("Viaje familiar")).toBeVisible();
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);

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
  const metadata = {
    title: `Disponibilidad ${suffix}`,
    date: day,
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
  const meeting = snapshotSchema.parse(created.data);
  expect(
    (
      await admin.rpc("publish_editor_snapshot", {
        p_meeting: meeting.meetingId,
        p_expected_version: meeting.version,
        p_metadata: metadata,
        p_blocks: [emptyBlock("Actividad disponibilidad")],
      })
    ).error,
  ).toBeNull();
  sql(
    `insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority) values('${orgId}','${meeting.meetingId}','${teamId}','${roleId}','critical');`,
  );

  const planner = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    viewport: page.viewportSize()!,
  });
  try {
    const p = await planner.newPage();
    await login(p, "e2e-admin@cronounidos.invalid");
    await p.goto(`/cronograma/${meeting.meetingId}/personas`);
    // «Asignar» abre una hoja de detalle (diálogo), ya no un desplegable.
    await p
      .getByRole("button", { name: "Asignar", exact: true })
      .first()
      .click();
    const position = p.getByRole("dialog", { name: /^Asignar/ });
    const person = position.locator(
      `input[name="personId"][value="${personId}"]`,
    );
    await expect(
      position.locator(".assign-row").filter({
        has: p.locator(`input[name="personId"][value="${personId}"]`),
      }),
    ).toContainText("No disponible");
    await person.check();
    // The reason is required: confirming without it sends nothing.
    await position.locator('button[name="ack"]').click();
    const reason = position.getByLabel("Motivo para asignar igual");
    await expect(reason).toBeFocused();
    expect(
      sql(
        `select count(*) from public.assignments where meeting_id='${meeting.meetingId}' and person_id='${personId}'`,
      ),
    ).toBe("0");
    await reason.fill("Es la única persona capacitada para este rol");
    await position.locator('button[name="ack"]').click();
    await expect(p.getByRole("status")).toContainText("Cambios guardados");
    expect(
      sql(
        `select reason from private.assignment_unavailability_overrides where meeting_id='${meeting.meetingId}' and person_id='${personId}'`,
      ),
    ).toBe("Es la única persona capacitada para este rol");
  } finally {
    await planner.close();
  }

  await page.goto("/disponibilidad");
  await expect(page).toHaveURL(/\/mi-servicio\?tab=disponibilidad$/);
  await page
    .getByRole("button", {
      name: "Quitar 16 de diciembre de 2029",
      exact: true,
    })
    .click();
  await page
    .getByRole("dialog")
    .or(page.getByRole("alertdialog"))
    .getByRole("button", { name: "Quitar", exact: true })
    .click();
  await expect(page.getByText("Días quitados")).toBeVisible();
  await expect(page.getByText("Viaje familiar")).toHaveCount(0);

  // The person answers from «Responder» of the Bandeja (the assignment waits
  // there, not in «Leer»); planning hears about it.
  await page.goto(`/bandeja?tab=responder&meeting=${meeting.meetingId}`);
  const response = page.locator(`[id="respuesta-${meeting.meetingId}"]`);
  await expect(response).toBeVisible();
  await response.getByRole("button", { name: "No puedo", exact: true }).click();
  await page.getByRole("button", { name: "Sí, confirmo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Respuesta guardada.");
  await expect(
    response.getByRole("button", {
      name: "Estado actual: No puedo",
      exact: true,
    }),
  ).toBeVisible();
  const planning = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    viewport: page.viewportSize()!,
  });
  try {
    const p = await planning.newPage();
    await login(p, "e2e-admin@cronounidos.invalid");
    // While the required post stays uncovered it waits in «Responder», and the
    // same matter is not repeated in «Leer».
    await p.goto("/bandeja?tab=responder");
    const gap = p.getByRole("link", {
      name: new RegExp(`Disponible Ficticia ${suffix} no puede`),
    });
    await expect(gap).toBeVisible();
    // On a computer it opens beside the list, and the meeting from there.
    let opens = gap;
    if (info.project.name.startsWith("desktop")) {
      await gap.click();
      const chosen = p.getByRole("region", { name: "Elegido" });
      await expect(
        chosen.getByRole("heading", {
          name: `Disponible Ficticia ${suffix} no puede`,
        }),
      ).toBeVisible();
      opens = chosen.getByRole("link", { name: "Abrir reunión" });
    }
    await expect(opens).toHaveAttribute(
      "href",
      `/cronograma/${meeting.meetingId}/personas`,
    );
    const declined = new RegExp(`Disponible Ficticia ${suffix} respondió que`);
    await p.goto("/bandeja?tab=leer");
    await expect(p.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(p.getByRole("link", { name: declined })).toHaveCount(0);
    // An optional post is not listed in «Responder»: its notice stays in «Leer».
    sql(
      `update public.meeting_required_positions set priority='optional' where meeting_id='${meeting.meetingId}';`,
    );
    await p.reload();
    // La respuesta del integrante llega como aviso informativo: la fila entera
    // es el enlace a los puestos y su nombre accesible suma el detalle.
    const notice = p.getByRole("link", {
      name: new RegExp(
        `^Sin leer: Disponible Ficticia ${suffix} respondió que no puede`,
      ),
    });
    await expect(notice).toBeVisible();
    // The decline notice opens that post with the assign sheet ready.
    await expect(notice).toHaveAttribute(
      "href",
      new RegExp(
        `^/cronograma/${meeting.meetingId}/personas\\?asignar=[0-9a-f-]{36}$`,
      ),
    );
  } finally {
    await planning.close();
  }
});
