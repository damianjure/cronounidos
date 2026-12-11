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
  await page.getByRole("button", { name: "Continuar con mi correo" }).click();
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

async function publishMeeting(
  client: Awaited<ReturnType<typeof adminClient>>["client"],
  orgId: string,
  title: string,
  date: string,
) {
  const metadata = {
    title,
    date,
    startLocalTime: "18:00",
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
  const meeting = snapshotSchema.parse(created.data);
  const published = await client.rpc("publish_editor_snapshot", {
    p_meeting: meeting.meetingId,
    p_expected_version: meeting.version,
    p_metadata: metadata,
    p_blocks: ["Apertura control", "Cierre control"].map((name) => ({
      ...emptyBlock(name),
      durationSeconds: 600,
    })),
  });
  expect(published.error).toBeNull();
  return meeting.meetingId;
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

async function menu(page: Page, item: string) {
  await page.getByRole("button", { name: "Más acciones" }).click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
}

const shot = (page: Page, name: string) =>
  process.env.E2E_SHOTS
    ? page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png` })
    : Promise.resolve();

test("live day: interrupt, cancel the request, resume and close the interrupted day", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const { client, orgId } = await adminClient();
  const meetingId = await publishMeeting(
    client,
    orgId,
    `Interrupción ${info.project.name} ${Date.now()}`,
    "2029-11-18",
  );
  const rows = () =>
    sql(
      `select status from private.live_interruptions where meeting_id='${meetingId}' order by requested_at`,
    ).split("\n");
  const pending = page.getByTestId("live-interruption-pending");
  const request = async () => {
    await menu(page, "Interrumpir jornada");
    await page
      .getByRole("button", { name: "Pedir la interrupción", exact: true })
      .click();
    await expect(pending).toBeVisible();
  };
  const interrupt = async () => {
    await request();
    await pending
      .getByRole("button", { name: "Confirmar la interrupción" })
      .click();
    await expect(page.getByTestId("live-resume")).toBeVisible({
      timeout: 20000,
    });
  };

  await login(page);
  await start(page, meetingId);

  await request();
  await shot(page, "live-interruption-requested");
  await pending.getByRole("button", { name: "Cancelar la solicitud" }).click();
  await expect(pending).toHaveCount(0);
  expect(rows()).toEqual(["cancelled"]);

  await interrupt();
  await shot(page, "live-interrupted");
  expect(rows()).toHaveLength(2);
  const resume = page.getByTestId("live-resume");
  await resume
    .getByLabel("Cómo sigue")
    .selectOption({ label: "Continuar «Apertura control»" });
  const minutes = resume.getByLabel("Minutos restantes");
  const apply = resume.getByRole("button", { name: "Reanudar la jornada" });
  // Less time than what is left is rejected and the day stays interrupted.
  await minutes.fill("9");
  await apply.click();
  await expect(page.getByRole("alert").first()).toContainText(
    "El tiempo restante no puede ser menor",
  );
  await minutes.fill("10");
  await apply.click();
  await expect(resume).toHaveCount(0);
  await shot(page, "live-resumed");
  expect(
    sql(
      `select status from public.meeting_live_state where meeting_id='${meetingId}'`,
    ),
  ).toBe("running");

  await interrupt();
  await resume.getByText("Cerrar jornada", { exact: true }).click();
  const close = resume.getByRole("button", {
    name: "Cerrar jornada definitivamente",
  });
  await expect(close).toBeDisabled();
  await resume.getByRole("checkbox").check();
  await close.click();
  await expect(resume).toHaveCount(0, { timeout: 20000 });
  await shot(page, "live-day-closed");
  expect(
    sql(`select status from public.meetings where id='${meetingId}'`),
  ).toBe("finished");
});

test("live control: substitute, handover and loss of the faculty, from two sessions", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(240000);
  const url = process.env.E2E_SUPABASE_URL!;
  const password = process.env.E2E_TEST_PASSWORD!;
  const { client, orgId } = await adminClient();
  const meetingId = await publishMeeting(
    client,
    orgId,
    `Cesión ${info.project.name} ${Date.now()}`,
    "2029-11-25",
  );
  // A second operator, created straight in the fixture organization.
  const service = createClient(url, process.env.E2E_SERVICE_ROLE_KEY!, options);
  const address = `e2e-operator-${randomUUID()}@cronounidos.invalid`;
  const created = await service.auth.admin.createUser({
    email: address,
    password,
    email_confirm: true,
    user_metadata: { display_name: "Operador DEMO" },
  });
  expect(created.error).toBeNull();
  const operatorId = created.data.user!.id;
  try {
    // Desde el 03/11 solo toman el control Administración o un Responsable de
    // Programa (private.user_is_live_delegate): un `operate_live` suelto no basta.
    execFileSync(
      "psql",
      [
        "--no-psqlrc",
        process.env.E2E_DB_URL!,
        "-v",
        "ON_ERROR_STOP=1",
        "-q",
        "-c",
        `begin;
insert into public.memberships(org_id,user_id,status) values('${orgId}'::uuid,'${operatorId}'::uuid,'approved') on conflict(org_id,user_id) do update set status='approved';
update public.profiles set approved_at=now(),profile_completed_at=now() where user_id='${operatorId}'::uuid;
select private.ensure_base_teams('${orgId}'::uuid);
commit;`,
      ],
      {
        stdio: "pipe",
        env: localPostgresEnvironment(process.env.E2E_DB_URL!),
      },
    );
    const programTeam = execFileSync(
      "psql",
      [
        "--no-psqlrc",
        process.env.E2E_DB_URL!,
        "-Atc",
        `select id from public.teams where org_id='${orgId}'::uuid and area_key='program'`,
      ],
      {
        encoding: "utf8",
        env: localPostgresEnvironment(process.env.E2E_DB_URL!),
      },
    ).trim();
    expect(
      (
        await client.rpc("save_member_access", {
          p_org: orgId,
          p_user: operatorId,
          p_person: null,
          p_special: null,
          p_areas: [{ team: programTeam, level: "responsible" }],
        })
      ).error,
    ).toBeNull();
    const holder = () =>
      sql(
        `select controller_user_id from private.live_control where meeting_id='${meetingId}'`,
      );
    const substitute = () =>
      sql(
        `select user_id from private.live_substitute where meeting_id='${meetingId}'`,
      );
    await login(page);
    await page.goto(`/en-vivo/${meetingId}`);
    const adminId = sql(`select id from auth.users where email='${email}'`);

    const picker = page.getByLabel("Suplente del control (opcional)");
    const choose = async (value: string) => {
      await picker.focus();
      await expect(picker.locator(`option[value="${value}"]`)).toHaveCount(1);
      await picker.selectOption(value);
    };
    await choose(operatorId);
    await expect.poll(substitute).toBe(operatorId);
    await choose("none");
    await expect.poll(substitute).toBe("");
    await choose(operatorId);
    await expect.poll(substitute).toBe(operatorId);
    await shot(page, "live-substitute");

    await start(page, meetingId);
    const context = await browser.newContext({
      baseURL: new URL(page.url()).origin,
    });
    try {
      const other = await context.newPage();
      await login(other, address);
      await other.goto(`/en-vivo/${meetingId}`);
      const offer = async () => {
        await menu(page, "Ceder el control");
        await page
          .getByLabel("Persona que recibe el control")
          .selectOption(operatorId);
        await expect(page.getByTestId("live-handover-offer")).toBeVisible({
          timeout: 20000,
        });
      };
      const incoming = other.getByTestId("live-handover-offer");

      // Someone else asks to interrupt: the controller is asked and answers.
      // Without the control there is no action bar: the request is a fold.
      await other
        .getByText("Interrumpir jornada", { exact: true })
        .click({ timeout: 30000 });
      await other
        .getByRole("button", { name: "Pedir la interrupción", exact: true })
        .click();
      const asked = page.getByTestId("live-interruption-pending");
      await asked
        .getByRole("button", { name: "Terminó", exact: true })
        // The database announces interruptions: both sides learn them well
        // before the 45 s safety poll.
        .click({ timeout: 10000 });
      await expect(other.getByTestId("live-interruption-answer")).toContainText(
        "Terminó",
        { timeout: 10000 },
      );
      await shot(other, "live-interruption-answered");
      await other
        .getByTestId("live-interruption-pending")
        .getByRole("button", { name: "Cancelar la solicitud" })
        .click();
      await expect(asked).toHaveCount(0, { timeout: 10000 });
      expect(
        sql(
          `select status||':'||answer from private.live_interruptions where meeting_id='${meetingId}'`,
        ),
      ).toBe("cancelled:finish");

      // The controller goes silent: the substitute is offered the control.
      await page.goto("about:blank");
      const lost = other.getByRole("region", { name: "Control del vivo" });
      await lost
        .getByRole("button", { name: "Aceptar el control" })
        .click({ timeout: 60000 });
      await expect.poll(holder).toBe(operatorId);
      await shot(other, "live-substitute-accepted");
      await page.goto(`/en-vivo/${meetingId}`);
      const mine = page.getByRole("region", { name: "Control del vivo" });
      await mine.getByRole("button", { name: "Tomar el control" }).click();
      await mine.getByRole("button", { name: "Sí, tomar el control" }).click();
      await expect.poll(holder).toBe(adminId);

      await offer();
      await expect(incoming).toBeVisible({ timeout: 30000 });
      await shot(other, "live-handover-offered");
      await incoming.getByRole("button", { name: "Ahora no" }).click();
      await expect(page.getByTestId("live-handover-offer")).toHaveCount(0, {
        timeout: 30000,
      });
      expect(holder()).toBe(adminId);

      await offer();
      await page.getByRole("button", { name: "Cancelar la cesión" }).click();
      await expect(page.getByTestId("live-handover-offer")).toHaveCount(0, {
        timeout: 30000,
      });
      expect(holder()).toBe(adminId);

      await offer();
      await expect(incoming).toBeVisible({ timeout: 30000 });
      await incoming
        .getByRole("button", { name: "Aceptar el control" })
        .click();
      await expect.poll(holder).toBe(operatorId);

      // Switching the live faculty off while controlling removes the control:
      // as a Programa collaborator that faculty is all that grants it.
      expect(
        (
          await client.rpc("save_member_access", {
            p_org: orgId,
            p_user: operatorId,
            p_person: null,
            p_special: null,
            p_areas: [{ team: programTeam, level: "collaborator" }],
          })
        ).error,
      ).toBeNull();
      for (const enabled of [true, false])
        expect(
          (
            await client.rpc("set_member_faculty", {
              p_org: orgId,
              p_team: programTeam,
              p_user: operatorId,
              p_faculty: "operate_live",
              p_enabled: enabled,
            })
          ).error,
        ).toBeNull();
      const revoked = other.getByTestId("live-control-revoked");
      await expect(revoked).toBeVisible({ timeout: 45000 });
      await shot(other, "live-control-revoked");
      await revoked.getByRole("button", { name: "Entendido" }).click();
      await expect(revoked).toHaveCount(0, { timeout: 20000 });
      expect(
        sql(
          `select count(*) from private.live_control_loss where meeting_id='${meetingId}' and user_id='${operatorId}' and dismissed_at is not null`,
        ),
      ).toBe("1");
    } finally {
      await context.close();
    }
  } finally {
    // Free the Programa seat first: a left-over responsible hits the limit and
    // breaks the next specs of the same run.
    await client.rpc("save_member_access", {
      p_org: orgId,
      p_user: operatorId,
      p_person: null,
      p_special: null,
      p_areas: [],
    });
    await service.auth.admin.deleteUser(operatorId);
  }
});
