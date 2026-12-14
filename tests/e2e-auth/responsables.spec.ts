import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";
import { expect, test } from "../helpers/local-browser";
import { openMobileEdit } from "../helpers/mobile-editor";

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

test("responsables: quien cargó una ausencia se agrega solo con motivo", async ({
  page,
}, info) => {
  const orgId = sql(
    "select id from public.organizations where slug='crono-e2e'",
  );
  const suffix = `${info.project.name}-${Date.now()}`;
  const teamId = uuid(
    sql(
      `insert into public.teams(org_id,name) values('${orgId}','Equipo resp ${suffix}') returning id`,
    ),
  );
  const personId = uuid(
    sql(`with p as (insert into public.people(org_id,first_name,last_name) values('${orgId}','Ausente','Ficticia ${suffix}') returning id),
m as (insert into public.team_memberships(org_id,team_id,person_id) select '${orgId}','${teamId}',id from p)
select id from p`),
  );
  const day = info.project.name.includes("mobile")
    ? "2029-11-18"
    : "2029-11-11";
  sql(
    `insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values('${orgId}','${personId}','${day}','${day}')`,
  );
  const client = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  await client.auth.signInWithPassword({
    email: "e2e-admin@cronounidos.invalid",
    password: process.env.E2E_TEST_PASSWORD!,
  });
  const metadata = {
    title: `Responsables ${suffix}`,
    date: day,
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
  const meeting = snapshotSchema.parse(created.data);
  const saved = await client.rpc("save_editor_snapshot", {
    p_meeting: meeting.meetingId,
    p_expected_version: meeting.version,
    p_metadata: metadata,
    p_blocks: [{ ...emptyBlock("Actividad con ausencia"), teamId }],
  });
  expect(saved.error).toBeNull();

  await page.goto("/ingresar");
  await page
    .getByRole("textbox", { name: "Correo electrónico" })
    .fill("e2e-admin@cronounidos.invalid");
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await page.goto(`/cronograma/${meeting.meetingId}`);
  if (info.project.name.includes("mobile")) await openMobileEdit(page);
  await page
    .getByRole("button", { name: "Personas", exact: true })
    .filter({ visible: true })
    .last()
    .click();
  const section = page
    .locator('[data-detail-section="team"]')
    .filter({ visible: true });
  const row = section.getByRole("button", { name: /^Ausente Ficticia/ });
  await expect(row).toContainText("No disponible");
  await row.click();
  await page.getByRole("button", { name: "Elegir a otra persona" }).click();
  await expect(row).toHaveAttribute("aria-pressed", "false");
  await row.click();
  await page
    .getByRole("alertdialog")
    .getByRole("textbox", { name: "Motivo" })
    .fill("La suplo yo");
  await page.getByRole("button", { name: "Agregar con motivo" }).click();
  await expect(row).toHaveAttribute("aria-pressed", "true");
  expect(
    sql(
      `select reason from private.assignment_unavailability_overrides where meeting_id='${meeting.meetingId}' and person_id='${personId}'`,
    ),
  ).toBe("La suplo yo");
});
