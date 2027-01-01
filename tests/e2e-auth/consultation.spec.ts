import { test, expect, type Page } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { emptyBlock } from "../../src/lib/editor/model";
const email = "e2e-admin@cronounidos.invalid";
async function login(page: Page, address = email) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(address);
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}
async function session() {
  const client = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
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
    .single();
  expect(membership.error).toBeNull();
  return { client, org: membership.data!.org_id as string };
}
test("consulta interna: publicado separado, detalles autorizados y lector sin edición ni notas", async ({
  page,
}, info) => {
  const { client, org } = await session();
  const suffix = randomUUID();
  const metadata = {
    title: `Consulta ${suffix}`,
    // Fecha futura fija: el cronograma busca en «Próximas» por defecto, y una
    // fecha pasada escondía la reunión de la lista.
    date: "2029-11-20",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const created = await client.rpc("create_editor_meeting", {
    p_org: org,
    p_metadata: metadata,
    p_template: null,
  });
  expect(created.error).toBeNull();
  const id = created.data.meetingId as string;
  const block = {
    ...emptyBlock("Alabanza publicada"),
    notes: `Nota publicada privada ${suffix}`,
  };
  const published = await client.rpc("publish_editor_snapshot", {
    p_meeting: id,
    p_expected_version: created.data.version,
    p_metadata: metadata,
    p_blocks: [block],
  });
  expect(published.error).toBeNull();
  const draft = await client.rpc("save_editor_snapshot", {
    p_meeting: id,
    p_expected_version: published.data.version,
    p_metadata: { ...metadata, title: `Borrador secreto ${suffix}` },
    p_blocks: [
      {
        ...published.data.blocks[0],
        name: "Actividad secreta sin publicar",
        notes: `Nota borrador ${suffix}`,
      },
    ],
  });
  expect(draft.error).toBeNull();
  await login(page);
  await page.goto(`/cronograma?q=${encodeURIComponent(metadata.title)}`);
  await page
    .getByRole("heading", { name: metadata.title, exact: true })
    .getByRole("link")
    .click();
  // On a computer the meeting opens beside the list, and from there its page.
  const mobile = info.project.name === "mobile-auth";
  if (!mobile) {
    const beside = page.getByRole("region", { name: "Reunión elegida" });
    await expect(beside).toContainText(metadata.title);
    await expect(beside).not.toContainText("Borrador secreto");
    await beside.locator(`a[href$="/cronograma/${id}/ver"]`).click();
  }
  await expect(page).toHaveURL(new RegExp(`/cronograma/${id}/ver$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    metadata.title,
  );
  await expect(
    page.getByText("Hay cambios sin publicar.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Editar", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Actividad secreta sin publicar")).toHaveCount(0);
  await page.getByRole("button", { name: /Alabanza publicada/ }).click();
  const activity = page.getByRole("region", { name: "Actividad elegida" });
  if (mobile) {
    await page.getByRole("button", { name: "Nota para Coordinación" }).click();
    await expect(
      page.getByRole("dialog", { name: "Nota para Coordinación", exact: true }),
    ).toContainText(block.notes);
    await page.getByRole("button", { name: "Cerrar detalles" }).click();
  } else await expect(activity).toContainText(block.notes);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.screenshot({
    path: info.outputPath("consulta-interna.png"),
    fullPage: true,
  });
  const initial = await client.rpc("create_editor_meeting", {
    p_org: org,
    p_metadata: { ...metadata, title: `Inicial ${suffix}` },
    p_template: null,
  });
  expect(initial.error).toBeNull();
  const service = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const address = `e2e-reader-${suffix}@cronounidos.invalid`;
  const user = await service.auth.admin.createUser({
    email: address,
    password: process.env.E2E_TEST_PASSWORD!,
    email_confirm: true,
  });
  expect(user.error).toBeNull();
  const uid = user.data.user!.id;
  expect([org, uid].every((id) => /^[0-9a-f-]{36}$/i.test(id))).toBe(true);
  try {
    execFileSync(
      "psql",
      [
        process.env.E2E_DB_URL!,
        "-v",
        "ON_ERROR_STOP=1",
        "-q",
        "-c",
        `begin;update public.profiles set approved_at=now(),profile_completed_at=now() where user_id='${uid}';insert into public.memberships(org_id,user_id,status) values('${org}','${uid}','approved');insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${uid}','read_agenda');commit;`,
      ],
      { stdio: "pipe" },
    );
    await page.context().clearCookies();
    await login(page, address);
    const response = await page.goto(`/cronograma/${id}/ver`);
    expect(response?.status()).toBe(200);
    const html = await response!.text();
    expect(html).not.toContain(block.notes);
    expect(html).not.toContain(`Nota borrador ${suffix}`);
    expect(html).not.toContain(`Borrador secreto ${suffix}`);
    await expect(
      page.getByRole("link", { name: "Editar", exact: true }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: /Alabanza publicada/ }).click();
    await expect(
      page.getByRole("button", { name: "Nota para Coordinación" }),
    ).toHaveCount(0);
    if (mobile)
      await page.getByRole("button", { name: "Cerrar detalles" }).click();
    else await expect(activity).toContainText("Alabanza publicada");
    await expect(page.getByText(block.notes)).toHaveCount(0);
    // loading.tsx streams the shell first, so a missing meeting answers 200 with
    // the not-found view instead of a 404 status. Assert what the reader sees.
    const expectNotFound = async (meetingId: string, title?: string) => {
      await page.goto(`/cronograma/${meetingId}/ver`);
      await expect(
        page.getByText("No encontramos esta reunión", { exact: false }),
      ).toBeVisible();
      if (title) await expect(page.locator("body")).not.toContainText(title);
    };
    await expectNotFound(initial.data.meetingId, `Inicial ${suffix}`);
    await expectNotFound(randomUUID());
    const publicResponse = await page.request.get(`/reuniones/${id}`);
    expect(publicResponse.status()).toBe(200);
    const shared = await publicResponse.text();
    expect(shared).not.toContain(block.notes);
    // The chat preview names the meeting; nobody without an account gets a list.
    expect(shared).toContain('property="og:title"');
    expect(shared).toContain('content="noindex, nofollow"');
    const list = await service.rpc("public_agenda", { p_meeting: null });
    expect(list.data).toEqual([]);
  } finally {
    // Only this test-created local identity; the global domain teardown remains scoped.
    await service.auth.admin.deleteUser(uid);
  }
});
test("mobile: equipos primero, pestañas y alta múltiple sin cuentas ni duplicados", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "mobile-auth",
    "Gestión mobile; el recorrido desktop existente se conserva.",
  );
  const { client, org } = await session();
  const suffix = randomUUID();
  const people = await client
    .from("people")
    .insert(
      [1, 2].map((n) => ({
        org_id: org,
        first_name: `Lote ${n}`,
        last_name: suffix,
        active: true,
      })),
    )
    .select("id,first_name,last_name");
  const team = await client
    .from("teams")
    .insert({ org_id: org, name: `Equipo lote ${suffix}`, active: true })
    .select("id,name")
    .single();
  expect(people.error).toBeNull();
  expect(team.error).toBeNull();
  const before = await client
    .from("memberships")
    .select("id", { count: "exact", head: true })
    .eq("org_id", org);
  await login(page);
  await page.goto("/personas?view=equipos");
  await expect(
    page
      .getByRole("navigation", { name: "Secciones de personas y equipos" })
      .getByRole("link", { name: "Equipos", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page
    .getByRole("link", { name: `Ver equipo ${team.data!.name}` })
    .click();
  await expect(
    page.getByRole("tab", { name: "Integrantes", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Funciones", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Funciones del equipo", exact: true }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Integrantes", exact: true }).click();
  await page
    .getByRole("button", { name: "Agregar persona", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Sumar varias" }).click();
  for (const p of people.data!)
    await dialog
      .getByRole("checkbox", {
        name: `${p.first_name} ${p.last_name}`,
        exact: true,
      })
      .check();
  await dialog.getByRole("searchbox").fill("Sin coincidencias");
  await expect(
    dialog.getByRole("button", { name: "Agregar 2 personas", exact: true }),
  ).toBeEnabled();
  await dialog
    .getByRole("button", { name: "Agregar 2 personas", exact: true })
    .click();
  await expect(dialog.getByRole("status").first()).toContainText(
    "2 personas se sumaron a",
  );
  const rows = await client
    .from("team_memberships")
    .select("person_id")
    .eq("org_id", org)
    .eq("team_id", team.data!.id);
  expect(rows.data?.map((m) => m.person_id).sort()).toEqual(
    people.data!.map((p) => p.id).sort(),
  );
  const after = await client
    .from("memberships")
    .select("id", { count: "exact", head: true })
    .eq("org_id", org);
  expect(after.count).toBe(before.count);
  // Whoever is already in the team is not offered again.
  for (const p of people.data!)
    await expect(
      dialog.getByRole("button", {
        name: `Sumar a ${p.first_name} ${p.last_name}`,
        exact: true,
      }),
    ).toHaveCount(0);
});
