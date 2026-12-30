import { test, expect, type Page } from "../helpers/local-browser";
import { releaseResponsibleSeats } from "../helpers/release-seats";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { localPostgresEnvironment } from "../../scripts/lib/local-postgres.mjs";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";

const email = "e2e-admin@cronounidos.invalid";
const options = { auth: { persistSession: false, autoRefreshToken: false } };

async function login(page: Page) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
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

test("en vivo: el control se cede, lo toma otra persona y se recupera con confirmación", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const url = process.env.E2E_SUPABASE_URL!;
  const password = process.env.E2E_TEST_PASSWORD!;
  const { client, orgId } = await adminClient();
  const meetingId = await publishMeeting(
    client,
    orgId,
    `Control ${info.project.name}`,
    "2029-11-11",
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
    const second = createClient(url, process.env.E2E_PUBLISHABLE_KEY!, options);
    expect(
      (await second.auth.signInWithPassword({ email: address, password }))
        .error,
    ).toBeNull();

    await login(page);
    await page.goto(`/en-vivo/${meetingId}`);
    await page
      .getByRole("button", {
        name: "Iniciar reunión",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", { name: "Confirmar inicio", exact: true })
      .click();
    const panel = page.getByRole("region", { name: "Control del vivo" });
    // Iniciar deja el control en quien inicia (transition_live). La consola lo
    // lee del relay, y sin Realtime cae en la consulta periódica de 10 s.
    const actions = page.getByRole("region", { name: "Acciones en vivo" });
    await expect(actions).toBeVisible({ timeout: 20000 });

    // Releasing leaves nobody in control; the other operator takes it.
    // Release is distinct from the directed «Ceder el control» handoff (⋮ menu).
    await page.getByRole("button", { name: "Más acciones" }).click();
    await page
      .getByRole("menuitem", { name: "Soltar el control", exact: true })
      .click();
    // It asks first: the live is left with nobody.
    await page
      .getByRole("dialog", { name: "¿Soltar el control?" })
      .getByRole("button", { name: "Soltar el control", exact: true })
      .click();
    await expect(panel).toContainText("El vivo está sin controlador");
    const taken = await second.rpc("take_live_control", {
      p_meeting: meetingId,
    });
    expect(taken.error).toBeNull();

    // The console learns it (Broadcast or the next sync) and can only watch.
    await page.reload();
    await expect(panel).toContainText("Operador DEMO tiene el control");
    await expect(
      page.getByRole("region", { name: "Acciones en vivo" }),
    ).toHaveCount(0);

    // Taking it back needs an explicit confirmation, and cancelling keeps it.
    await panel.getByRole("button", { name: "Tomar el control" }).click();
    await expect(panel).toContainText(
      "La otra persona dejará de poder avanzar",
    );
    await panel.getByRole("button", { name: "Cancelar" }).click();
    await expect(panel).toContainText("Operador DEMO tiene el control");
    await panel.getByRole("button", { name: "Tomar el control" }).click();
    await panel.getByRole("button", { name: "Sí, tomar el control" }).click();
    await expect(actions).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Acciones en vivo" }),
    ).toBeVisible();

    // The previous holder can no longer advance the meeting.
    const state = await second.rpc("get_live_control", {
      p_meeting: meetingId,
    });
    expect(state.error).toBeNull();
    expect(state.data).toMatchObject({ hasController: true, isMe: false });
  } finally {
    releaseResponsibleSeats([operatorId]);
    await service.auth.admin.deleteUser(operatorId);
  }
});

test("compartir por WhatsApp: abre wa.me con el enlace público de la reunión", async ({
  page,
}, info) => {
  const { client, orgId } = await adminClient();
  const meetingId = await publishMeeting(
    client,
    orgId,
    `Compartir ${info.project.name}`,
    "2029-11-18",
  );
  await login(page);
  // Capture the popup target instead of opening a real WhatsApp tab.
  await page.addInitScript(() => {
    (window as unknown as { __opened: string[] }).__opened = [];
    window.open = (target?: string | URL) => {
      (window as unknown as { __opened: string[] }).__opened.push(
        String(target),
      );
      return null;
    };
  });
  // PDF, link and WhatsApp live together on the «Compartir» screen.
  await page.goto(`/cronograma/${meetingId}/compartir`);
  await page
    .getByRole("button", { name: "Compartir por WhatsApp", exact: true })
    .click();
  const opened = await page.evaluate(
    () => (window as unknown as { __opened: string[] }).__opened,
  );
  expect(opened).toHaveLength(1);
  const target = new URL(opened[0]);
  expect(target.origin + target.pathname).toBe("https://wa.me/");
  const text = target.searchParams.get("text")!;
  expect(text).toContain(`Compartir ${info.project.name}`);
  expect(text).toContain("18 de noviembre");
  expect(text).toContain(`/reuniones/${meetingId}`);
});
