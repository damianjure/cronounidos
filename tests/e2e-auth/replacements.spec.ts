import { test, expect, type Page } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { localPostgresEnvironment } from "../../scripts/lib/local-postgres.mjs";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";

const email = "e2e-admin@cronounidos.invalid";
const options = { auth: { persistSession: false, autoRefreshToken: false } };

async function login(page: Page, address = email) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(address);
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

async function adminClient() {
  const client = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    options,
  );
  const auth = await client.auth.signInWithPassword({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
  });
  expect(auth.error).toBeNull();
  const membership = await client
    .from("memberships")
    .select("org_id")
    .eq("user_id", auth.data.user!.id)
    .eq("status", "approved")
    .single();
  expect(membership.error).toBeNull();
  return { client, orgId: membership.data!.org_id as string };
}

function sql(query: string) {
  const db = process.env.E2E_DB_URL!;
  return execFileSync("psql", ["--no-psqlrc", db, "-Atc", query], {
    encoding: "utf8",
    env: localPostgresEnvironment(db),
  }).trim();
}

async function start(page: Page, meetingId: string) {
  await page.goto(`/en-vivo/${meetingId}`);
  await page
    .getByRole("button", { name: "Iniciar reunión", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirmar inicio", exact: true })
    .click();
  // Holding the control shows the action bar (no «Control del vivo» notice).
  await expect(
    page.getByRole("region", { name: "Acciones en vivo" }),
  ).toBeVisible({ timeout: 20000 });
}

const shot = (page: Page, name: string) =>
  process.env.E2E_SHOTS
    ? page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png` })
    : Promise.resolve();

// Open every fold of «Personas»: the blocks come closed.
const unfold = async (page: Page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() =>
    document
      .querySelectorAll(
        "details.fold-form, details.fold-row, details.fold-row details",
      )
      .forEach((d) => ((d as HTMLDetailsElement).open = true)),
  );
};

test("replacements: availability link, block person and the whole live replacement round", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(180000);
  const url = process.env.E2E_SUPABASE_URL!;
  const password = process.env.E2E_TEST_PASSWORD!;
  const { client, orgId } = await adminClient();
  const suffix = `${info.project.name}-${Date.now()}`;
  const date = "2029-12-02";
  const insert = async (table: string, rows: object | object[]) => {
    const result = await client.from(table).insert(rows).select("id");
    expect(result.error).toBeNull();
    return result.data!.map((r) => r.id as string);
  };
  const [teamId] = await insert("teams", {
    org_id: orgId,
    name: `Reemplazos ${suffix}`,
  });
  const [roleId] = await insert("roles", {
    org_id: orgId,
    team_id: teamId,
    name: `Cámara ${suffix}`,
  });
  const people = await insert(
    "people",
    ["Original", "Propuesta", "Tercera"].map((first_name) => ({
      org_id: orgId,
      first_name: `${first_name} ${suffix}`,
      last_name: "Ficticia",
    })),
  );
  const [original, proposed, third] = people;
  await insert(
    "team_memberships",
    people.map((person_id) => ({
      org_id: orgId,
      team_id: teamId,
      person_id,
    })),
  );
  const metadata = {
    title: `Reemplazos ${suffix}`,
    date,
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const created = await client.rpc("create_editor_meeting", {
    p_org: orgId,
    p_metadata: metadata,
    p_template: null,
  });
  expect(created.error).toBeNull();
  const draft = snapshotSchema.parse(created.data);
  const published = await client.rpc("publish_editor_snapshot", {
    p_meeting: draft.meetingId,
    p_expected_version: draft.version,
    p_metadata: metadata,
    p_blocks: [
      {
        ...emptyBlock("Actividad con responsable"),
        durationSeconds: 600,
        responsibles: [
          { personId: original, teamId, roleId, assignmentId: null },
        ],
      },
    ],
  });
  expect(published.error).toBeNull();
  const meetingId = draft.meetingId;
  const configured = await client.rpc("configure_meeting_position", {
    p_meeting: meetingId,
    p_version: snapshotSchema.parse(published.data).version,
    p_team: teamId,
    p_role: roleId,
    p_priority: "required",
    p_quantity: 1,
  });
  expect(configured.error).toBeNull();

  // The proposed person has an account that may assign and confirm for the team:
  // «Respuestas» inside «Personas» is only drawn for who answers for others.
  const service = createClient(url, process.env.E2E_SERVICE_ROLE_KEY!, options);
  const address = `e2e-replacement-${randomUUID()}@cronounidos.invalid`;
  const account = await service.auth.admin.createUser({
    email: address,
    password,
    email_confirm: true,
    user_metadata: { display_name: "Propuesta DEMO" },
  });
  expect(account.error).toBeNull();
  const userId = account.data.user!.id;
  try {
    sql(`insert into public.memberships(org_id,user_id,status) values('${orgId}','${userId}','approved') on conflict(org_id,user_id) do update set status='approved';
update public.profiles set org_id='${orgId}', person_id='${proposed}', approved_at=now(), profile_completed_at=now() where user_id='${userId}';
insert into public.permission_grants(org_id,subject_user_id,team_id,permission) values('${orgId}','${userId}','${teamId}','assign'),('${orgId}','${userId}','${teamId}','read_people'),('${orgId}','${userId}','${teamId}','confirm');
insert into private.availability_requests(org_id,team_id,person_id,date) values('${orgId}','${teamId}','${third}','${date}')`);

    await login(page);
    const personas = `/cronograma/${meetingId}/personas`;
    const open = async () => {
      await page.goto(`${personas}?reemplazos=1`);
      await unfold(page);
    };

    // 1. An answer of the day that never reached the meeting is loaded.
    await page.goto(personas);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Reintentar carga" }).click();
    await expect(page).toHaveURL(/disp=ok/, { timeout: 20000 });
    await expect(page.getByText("Disponibilidad actualizada.")).toBeVisible();
    expect(
      sql(
        `select meeting_id from private.availability_requests where team_id='${teamId}'`,
      ),
    ).toBe(meetingId);

    // 2. Assign the post from its sheet.
    await unfold(page);
    const post = page
      .locator('li[id^="puesto-"]')
      .filter({ hasText: `Cámara ${suffix}` });
    await post.getByRole("button", { name: "Asignar", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: /^Asignar/ });
    await sheet.locator(`input[name="personId"][value="${original}"]`).check();
    await sheet.locator('button[name="ack"]').click();
    await expect(post).not.toContainText("Guardando…", { timeout: 20000 });
    await expect(post).toContainText("Pendiente", { timeout: 20000 });

    // 3. Replace who leads an activity, in the draft.
    await open();
    await post.getByRole("button").first().click();
    await page
      .getByRole("dialog")
      .locator(".place-list > li")
      .filter({ hasText: "Actividad del programa" })
      .getByRole("button", { name: "Reemplazar", exact: true })
      .click();
    const submit = page.getByRole("button", {
      name: "Proponer reemplazo",
      exact: true,
    });
    const leader = page.locator("form").filter({ has: submit });
    await leader.locator('select[name="personId"]').selectOption(third);
    await leader.locator('input[name="ack"]').check();
    await submit.click();
    await expect
      .poll(() =>
        sql(
          `select count(*) from public.assignment_events e join public.assignments a on a.id=e.assignment_id where a.meeting_id='${meetingId}' and e.event='replacement_proposed'`,
        ),
      )
      .toBe("1");
    await shot(page, "replacement-block-person");

    // 4. The live replacement round needs the meeting running.
    await start(page, meetingId);
    const firstReplacement = page.getByRole("link", {
      name: "Pedir reemplazo",
      exact: true,
    });
    await firstReplacement.evaluate((link) =>
      link.scrollIntoView({ block: "center" }),
    );
    await shot(page, "vivo-reemplazo-entrada");
    await firstReplacement.click();
    await expect(page).toHaveURL(/reemplazos=1#reemplazos$/);
    await expect(page.locator('select[name="target"]')).toBeVisible();
    await shot(page, "vivo-reemplazo-formulario");
    const state = () =>
      sql(
        `select status||':'||manual from public.live_replacements where meeting_id='${meetingId}' order by requested_at desc limit 1`,
      );
    const request = async (fromLive = false) => {
      if (!fromLive) await open();
      const form = page.locator("form").filter({
        has: page.getByRole("button", { name: "Necesita reemplazo" }),
      });
      const target = form.locator('select[name="target"]');
      const value = await target
        .locator("option", { hasText: `Original ${suffix}` })
        .first()
        .getAttribute("value");
      await target.selectOption(value!);
      await form.locator('input[name="reason"]').fill("Se sintió mal");
      await form.getByRole("button", { name: "Necesita reemplazo" }).click();
      await expect.poll(state).toBe("needed:false");
    };
    const act = async (button: string, expected: string) => {
      await open();
      await page.getByRole("button", { name: button, exact: true }).click();
      await expect.poll(state).toBe(expected);
    };
    const choose = async (operation: string, expected: string) => {
      await open();
      const form = page.locator("form.replace-pick");
      await form.locator(`input[name="personId"][value="${proposed}"]`).check();
      await form
        .locator(`button[name="operation"][value="${operation}"]`)
        .click();
      await expect.poll(state).toBe(expected);
    };

    await request(true);
    await page.goto(`/en-vivo/${meetingId}`);
    const replacements = page.getByRole("region", { name: "Reemplazos" });
    await expect(replacements.getByText("Necesita reemplazo")).toBeVisible();
    const replacementRead = "**/rest/v1/live_replacements?*";
    await page.route(replacementRead, (route) =>
      route.fulfill({
        status: 500,
        json: { message: "Lectura no disponible" },
      }),
    );
    try {
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await expect(replacements.getByRole("status")).toContainText(
        "No se pudieron actualizar los reemplazos",
        { timeout: 15_000 },
      );
      await expect(replacements.getByText("Necesita reemplazo")).toBeVisible();
    } finally {
      await page.unroute(replacementRead);
    }
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(replacements.getByRole("status")).toHaveCount(0);
    await expect(replacements.getByText("Necesita reemplazo")).toBeVisible();
    await choose("propose", "proposed:false");
    await shot(page, "replacement-proposed");
    await act("Cancelar propuesta", "needed:false");
    await choose("propose", "proposed:false");

    const context = await browser.newContext({
      baseURL: new URL(page.url()).origin,
    });
    try {
      const other = await context.newPage();
      await login(other, address);
      // She says no from the Bandeja…
      await other.goto("/bandeja?tab=responder");
      await other.getByRole("button", { name: "No puedo" }).first().click();
      await expect.poll(state).toBe("needed:false");
      // …and yes from «Personas», when proposed again.
      await choose("propose", "proposed:false");
      await other.goto(personas);
      await unfold(other);
      await shot(other, "replacement-answer-personas");
      await other.getByRole("button", { name: "Acepto reemplazar" }).click();
      await expect.poll(state).toBe("accepted:false");
    } finally {
      await context.close();
    }

    await act("La persona original vuelve", "returned:false");
    await request();
    await choose("record", "accepted:true");
    await shot(page, "replacement-recorded");
    await act("La persona original vuelve", "returned:true");
    await request();
    await act("Ya no necesita reemplazo", "returned:false");
  } finally {
    await service.auth.admin.deleteUser(userId);
  }
});
