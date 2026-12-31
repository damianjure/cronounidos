import { test, expect } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";

test("Editor: cronograma accesible, sin gestión de directorio/contactos/cuentas", async ({
  page,
}, info) => {
  const url = process.env.E2E_SUPABASE_URL!;
  const password = process.env.E2E_TEST_PASSWORD!;
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, process.env.E2E_PUBLISHABLE_KEY!, options);
  const service = createClient(url, process.env.E2E_SERVICE_ROLE_KEY!, options);
  expect(
    (
      await admin.auth.signInWithPassword({
        email: "e2e-admin@cronounidos.invalid",
        password,
      })
    ).error,
  ).toBeNull();
  const membership = await admin
    .from("memberships")
    .select("org_id")
    .eq("user_id", (await admin.auth.getUser()).data.user!.id)
    .single();
  expect(membership.error).toBeNull();
  const org = membership.data!.org_id as string;
  const address = `e2e-editor-${randomUUID()}@cronounidos.invalid`;
  const created = await service.auth.admin.createUser({
    email: address,
    password,
    email_confirm: true,
    user_metadata: { display_name: "Editor DEMO" },
  });
  expect(created.error).toBeNull();
  const userId = created.data.user!.id;
  try {
    expect(
      (
        await admin.rpc("register_invited_member", {
          p_org: org,
          p_user: userId,
        })
      ).error,
    ).toBeNull();
    // Approving asks for a team: the base ones have to exist.
    const programTeam = execFileSync(
      "psql",
      [
        "--no-psqlrc",
        process.env.E2E_DB_URL!,
        "-Atc",
        `select private.ensure_base_teams('${org}'::uuid); select id from public.teams where org_id='${org}'::uuid and area_key='program'`,
      ],
      { encoding: "utf8" },
    )
      .trim()
      .split("\n")
      .pop()!;
    // Archived below while the approval page is open: that page is then old.
    const oldTeam = `Equipo E2E ${userId.slice(0, 8)}`;
    expect(
      (await service.from("teams").insert({ org_id: org, name: oldTeam }))
        .error,
    ).toBeNull();
    await page.goto("/personas?view=por-aprobar");
    await expect(page).toHaveURL(/\/ingresar\?volver=/);
    await expect(
      page.getByText("Tu sesión venció. Ingresá de nuevo."),
    ).toHaveCount(0);
    await page
      .getByRole("textbox", { name: "Correo electrónico" })
      .fill("e2e-admin@cronounidos.invalid");
    await page.getByRole("textbox", { name: "Contraseña" }).fill(password);
    await page.getByRole("button", { name: "Ingresar", exact: true }).click();
    await expect(page).toHaveURL(/\/personas\?view=por-aprobar$/);
    const pending = page
      .getByRole("listitem")
      .filter({ hasText: "Editor DEMO" });
    await pending.getByRole("link", { name: "Revisar", exact: true }).click();
    await page.screenshot({
      path: info.outputPath("editor-approval.png"),
      fullPage: false,
    });
    const approve = page.getByRole("button", { name: "Aprobar", exact: true });
    await approve.click();
    await expect(page.getByText("Elegí al menos un equipo")).toBeVisible();
    const teams = page.getByRole("group", { name: "¿En qué equipo sirve?" });
    const old = teams.getByRole("button", { name: oldTeam, exact: true });
    await old.click();
    expect(
      (
        await service
          .from("teams")
          .update({ active: false })
          .eq("org_id", org)
          .eq("name", oldTeam)
      ).error,
    ).toBeNull();
    // The page still counts that team; the server does not.
    await approve.click();
    await expect(page.getByText("Elegí al menos un equipo")).toBeVisible();
    const waiting = await service
      .from("memberships")
      .select("status")
      .eq("org_id", org)
      .eq("user_id", userId)
      .single();
    expect(waiting.data?.status).toBe("pending");
    await old.click();
    await teams
      .getByRole("button")
      .filter({ hasNotText: oldTeam })
      .first()
      .click();
    await approve.click();
    await expect(page.getByRole("status")).toContainText(
      "Operación completada",
    );
    // V2: ya no existe el perfil «Editor». Su equivalente es Integrante de
    // Programa (plan y edit_schedule globales, sin contactos ni cuentas).
    expect(
      (
        await admin.rpc("save_member_access", {
          p_org: org,
          p_user: userId,
          p_person: null,
          p_special: null,
          p_areas: [{ team: programTeam, level: "collaborator" }],
        })
      ).error,
    ).toBeNull();
    await page.context().clearCookies();
    const reader = createClient(url, process.env.E2E_PUBLISHABLE_KEY!, options);
    expect(
      (await reader.auth.signInWithPassword({ email: address, password }))
        .error,
    ).toBeNull();
    expect((await reader.rpc("can_edit_meetings", { p_org: org })).data).toBe(
      true,
    );
    expect(
      (
        await reader.rpc("has_permission", {
          p_org: org,
          p_permission: "manage_contacts",
          p_team: null,
        })
      ).data,
    ).toBe(false);
    expect(
      (
        await reader
          .from("person_contacts")
          .select("person_id")
          .eq("org_id", org)
      ).data,
    ).toEqual([]);
    expect(
      (
        await reader
          .from("people")
          .insert({ org_id: org, first_name: "No", last_name: "Permitido" })
      ).error,
    ).not.toBeNull();
    await page.goto("/ingresar");
    await page
      .getByRole("textbox", { name: "Correo electrónico" })
      .fill(address);
    await page.getByRole("textbox", { name: "Contraseña" }).fill(password);
    await page.getByRole("button", { name: "Ingresar", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Completá tus datos" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Guardar y continuar" }).click();
    await expect(page).toHaveURL(/\/inicio$/);
    await page.goto("/cronograma/nueva");
    await expect(
      page.getByRole("heading", { name: "Nueva reunión", exact: true }),
    ).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.goto("/personas?view=personas");
    await expect(
      page.getByRole("heading", { name: "Personas y equipos", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Agregar persona", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Guardar contacto", exact: true }),
    ).toHaveCount(0);
    await page.goto("/administracion/reportes");
    // Desde el 04/11/2026 toda página sin permiso responde el mismo 404.
    await expect(
      page.getByRole("heading", { name: "No encontramos esta página" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Volver al inicio", exact: true }),
    ).toHaveAttribute("href", "/?ir=inicio");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath("editor-access-denied.png"),
      fullPage: true,
    });
  } finally {
    // Only this freshly-created local test identity; no real account or meeting.
    expect([org, userId].every((value) => /^[0-9a-f-]{36}$/i.test(value))).toBe(
      true,
    );
    execFileSync(
      "psql",
      [
        process.env.E2E_DB_URL!,
        "-v",
        "ON_ERROR_STOP=1",
        "-q",
        "-c",
        `begin;delete from public.permission_grants where org_id='${org}' and subject_user_id='${userId}';delete from public.memberships where org_id='${org}' and user_id='${userId}';delete from public.teams where org_id='${org}' and name='Equipo E2E ${userId.slice(0, 8)}';commit;`,
      ],
      { stdio: "pipe" },
    );
    expect((await service.auth.admin.deleteUser(userId)).error).toBeNull();
  }
});
