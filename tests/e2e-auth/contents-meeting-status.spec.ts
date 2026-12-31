import { execFileSync } from "node:child_process";
import { localPostgresEnvironment } from "../../scripts/lib/local-postgres.mjs";
import { expect, test } from "../helpers/local-browser";

test("Contenidos pone una reunión finalizada por adelantado en Pasadas", async ({
  page,
}, info) => {
  const suffix = info.project.name;
  const finished = `Reunión cerrada de prueba (${suffix})`;
  const upcoming = `Reunión por preparar (${suffix})`;
  const dbUrl = process.env.E2E_DB_URL!;
  const db = localPostgresEnvironment(dbUrl);
  execFileSync(
    "psql",
    [
      dbUrl,
      "-X",
      "-q",
      "-v",
      "ON_ERROR_STOP=1",
      "-c",
      `
      insert into public.meetings (org_id, title, date, start_local_time)
      select o.id, m.title, (now() at time zone 'America/Argentina/Buenos_Aires')::date + 7, '10:00'
      from public.organizations o cross join (values ('${finished}'), ('${upcoming}')) m(title)
      where o.slug = 'crono-e2e';

      insert into public.meeting_revisions
        (org_id, meeting_id, revision, created_by, published_at, scheduled_start, timezone)
      select m.org_id, m.id, 1, u.id, now(),
             (m.date + m.start_local_time) at time zone m.timezone, m.timezone
      from public.meetings m join public.organizations o on o.id = m.org_id
      cross join auth.users u
      where o.slug = 'crono-e2e' and m.title = '${finished}'
        and u.email = 'e2e-admin@cronounidos.invalid';

      update public.meetings m
      set published_revision_id = r.id, status = 'finished', closed_at = now()
      from public.meeting_revisions r, public.organizations o
      where m.id = r.meeting_id and m.org_id = o.id and o.slug = 'crono-e2e'
        and m.title = '${finished}';
    `,
    ],
    { env: db },
  );

  await page.goto("/ingresar");
  await page
    .getByRole("textbox", { name: "Correo electrónico" })
    .fill("e2e-admin@cronounidos.invalid");
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await page.goto("/recursos?tab=contenidos&vista=reunion");
  const contents = page.getByLabel("Contenidos por reunión");
  await expect(
    contents.getByRole("link", { name: upcoming, exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("proximas.png"),
    fullPage: true,
  });
  await expect(
    contents.getByRole("link", { name: finished, exact: true }),
  ).toHaveCount(0);
  await contents.getByRole("link", { name: "Pasadas", exact: true }).click();
  const card = contents.getByRole("listitem").filter({
    has: page.getByRole("link", { name: finished, exact: true }),
  });
  await expect(card).toContainText("Finalizada");
  await expect(card).not.toContainText("Borrador");
  await expect(card.locator(".date-tile")).toHaveText(
    /^\d{1,2}\s*[a-z]{3,4}$/i,
  );
  await page.screenshot({
    path: info.outputPath("pasadas.png"),
    fullPage: true,
  });
});
