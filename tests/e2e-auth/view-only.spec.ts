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

function sql(query: string) {
  const db = process.env.E2E_DB_URL!;
  return execFileSync("psql", ["--no-psqlrc", db, "-Atc", query], {
    encoding: "utf8",
    env: localPostgresEnvironment(db),
  }).trim();
}

const shot = (page: Page, name: string) =>
  process.env.E2E_SHOTS
    ? page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png` })
    : Promise.resolve();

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

// «Solo ve» (the retired «Observa»): an approved member with no team role. The
// screens this change touched must offer that account nothing new.
test("view only member: retired addresses and the touched screens", async ({
  page,
}, info) => {
  const url = process.env.E2E_SUPABASE_URL!;
  const password = process.env.E2E_TEST_PASSWORD!;
  const { client, orgId } = await adminClient();
  const meetingId = await publishMeeting(
    client,
    orgId,
    `Solo ve ${info.project.name} ${Date.now()}`,
    "2029-12-09",
  );
  const service = createClient(url, process.env.E2E_SERVICE_ROLE_KEY!, options);
  const address = `e2e-view-${randomUUID()}@cronounidos.invalid`;
  const account = await service.auth.admin.createUser({
    email: address,
    password,
    email_confirm: true,
    user_metadata: { display_name: "Solo Ve DEMO" },
  });
  expect(account.error).toBeNull();
  const userId = account.data.user!.id;
  try {
    sql(`insert into public.memberships(org_id,user_id,status) values('${orgId}','${userId}','approved') on conflict(org_id,user_id) do update set status='approved';
update public.profiles set org_id='${orgId}', approved_at=now(), profile_completed_at=now() where user_id='${userId}';
insert into public.permission_grants(org_id,subject_user_id,permission) values('${orgId}','${userId}','read_agenda') on conflict do nothing`);
    const broken: string[] = [];
    page.on("pageerror", (error) => broken.push(error.message));
    page.on("response", (response) => {
      if (response.status() >= 500) broken.push(response.url());
    });
    await login(page, address);
    const visit = async (path: string, name: string) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const seen = {
        path: path.replace(meetingId, "M"),
        final: page
          .url()
          .replace(/^https?:\/\/[^/]+/, "")
          .replace(meetingId, "M"),
        title: await page.locator("h1").first().innerText(),
        buttons: await page.locator("main button:visible").allInnerTexts(),
      };
      console.log("SEEN", JSON.stringify(seen));
      await shot(page, `view-only-${name}`);
      return seen;
    };
    const personas = await visit(
      `/cronograma/${meetingId}/personas`,
      "personas",
    );
    const puestos = await visit(`/cronograma/${meetingId}/puestos`, "puestos");
    expect(puestos.final).toBe(personas.final);
    expect(puestos.title).toBe(personas.title);
    expect(personas.title).toMatch(/No encontramos|No tenés acceso/);
    const answers = await visit(
      `/confirmaciones?meeting=${meetingId}`,
      "confirmaciones",
    );
    expect(answers.final).toMatch(/^\/respuestas\?.*tab=confirmar/);
    const closing = await visit(
      `/cronograma/${meetingId}/participacion`,
      "participacion",
    );
    expect(closing.final).toMatch(/^\/cronograma\/M\/cierre/);
    const live = await visit(`/en-vivo/${meetingId}`, "en-vivo");
    expect(live.buttons.join(" ")).not.toMatch(/Iniciar|Cerrar/);
    await expect(
      page.getByRole("link", { name: "Ver respuestas" }),
    ).toHaveCount(0);
    await visit(`/recursos?tab=canciones`, "canciones");
    expect(broken).toEqual([]);
  } finally {
    await service.auth.admin.deleteUser(userId);
  }
});
