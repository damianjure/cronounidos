import { test, expect, type Page } from "../helpers/local-browser";
import { releaseResponsibleSeats } from "../helpers/release-seats";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { localPostgresEnvironment } from "../../scripts/lib/local-postgres.mjs";

// Smoke tour per role (recorrido del 18/11/2026): the person signs in, the menu
// shows exactly what their role should (docs/flujos/app-reordenada-2026-11-25.md
// and src/lib/nav.ts), and every entry opens a real screen: no 404, no empty page,
// no technical wording and, on the phone, no sideways scroll.

const adminEmail = "e2e-admin@cronounidos.invalid";
const options = { auth: { persistSession: false, autoRefreshToken: false } };

type Level = "responsible" | "collaborator";
type RoleCase = {
  key: string;
  team: "music" | "program" | null;
  level: Level | null;
  workHref: string;
  /** Menu entries (by destination) the role must see, bottom bar plus «Más». */
  menu: string[];
  /** Pastor is its own access, not a team level. */
  pastor?: boolean;
};

const roles: RoleCase[] = [
  {
    key: "programa-integrante",
    team: "program",
    level: "collaborator",
    workHref: "/cronograma",
    menu: [
      "/inicio",
      "/bandeja",
      "/cronograma",
      "/mi-servicio",
      "/recursos",
      "/personas",
      "/cuenta",
    ],
  },
  {
    key: "pastor",
    team: null,
    level: null,
    pastor: true,
    workHref: "/cronograma",
    // «Recursos» has nothing for who is only Pastor (DECISIONS 30/12/2026).
    menu: ["/inicio", "/bandeja", "/cronograma", "/cuenta"],
  },
  {
    key: "integrante",
    team: "music",
    level: "collaborator",
    // The bar's third slot is «Reuniones» for everybody; «Mi servicio» is in «Más».
    workHref: "/cronograma",
    menu: [
      "/inicio",
      "/bandeja",
      "/mi-servicio",
      "/cronograma",
      "/recursos",
      "/personas",
      "/cuenta",
    ],
  },
  {
    key: "responsable",
    team: "music",
    level: "responsible",
    workHref: "/mi-area",
    menu: [
      "/inicio",
      "/bandeja",
      "/cronograma",
      "/mi-servicio",
      "/mi-area",
      "/recursos",
      "/personas",
      "/administracion/historial",
      "/cuenta",
    ],
  },
  {
    key: "programa",
    team: "program",
    level: "responsible",
    workHref: "/cronograma",
    menu: [
      "/inicio",
      "/bandeja",
      "/cronograma",
      "/mi-servicio",
      // 22/12/2026: Admin and Coordinación follow every team («Equipo»).
      "/mi-area",
      "/recursos",
      "/personas",
      "/administracion/historial",
      "/cuenta",
    ],
  },
  {
    key: "admin",
    team: null,
    level: null,
    workHref: "/cronograma",
    menu: [
      "/inicio",
      "/bandeja",
      "/cronograma",
      "/mi-area",
      "/recursos",
      "/personas",
      "/administracion/historial",
      "/administracion/reportes",
      "/cuenta",
    ],
  },
];

// Every destination the menu can offer; anything else on the page is not menu.
const menuHrefs = new Set([
  ...roles.flatMap((role) => role.menu),
  "/en-vivo",
  // Former menu entry, now a view of «Reuniones»: listed so a stray menu link
  // to it still fails the comparison.
  "/calendario",
]);

function localSql(sql: string) {
  const url = process.env.E2E_SUPABASE_URL!;
  const db = process.env.E2E_DB_URL!;
  if (
    url !== "http://127.0.0.1:54321" ||
    !/^postgresql?:\/\/(?:postgres(?::[^@]+)?@)?127\.0\.0\.1:54322\/postgres(?:\?.*)?$/.test(
      db,
    )
  )
    throw new Error("El recorrido por rol solo puede tocar Supabase local.");
  execFileSync(
    "psql",
    ["--no-psqlrc", db, "-v", "ON_ERROR_STOP=1", "-q", "-c", sql],
    { stdio: "pipe", env: localPostgresEnvironment(db) },
  );
}

async function login(page: Page, email: string, password: string) {
  await page.context().clearCookies();
  await page.goto("/ingresar");
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload();
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page.getByRole("textbox", { name: "Contraseña" }).fill(password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

/** An approved account in the E2E organization with the role's team level. */
async function createAccount(role: RoleCase) {
  const url = process.env.E2E_SUPABASE_URL!;
  const password = process.env.E2E_TEST_PASSWORD!;
  if (!role.pastor && !role.team) return { email: adminEmail, userId: null };
  const asAdmin = createClient(url, process.env.E2E_PUBLISHABLE_KEY!, options);
  const signedIn = await asAdmin.auth.signInWithPassword({
    email: adminEmail,
    password,
  });
  expect(signedIn.error).toBeNull();
  const membership = await asAdmin
    .from("memberships")
    .select("org_id")
    .eq("user_id", signedIn.data.user!.id)
    .single();
  expect(membership.error).toBeNull();
  const orgId = membership.data!.org_id as string;
  const service = createClient(url, process.env.E2E_SERVICE_ROLE_KEY!, options);
  const email = `e2e-rol-${role.key}-${randomUUID()}@cronounidos.invalid`;
  const created = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: `Rol ${role.key} E2E` },
  });
  expect(created.error).toBeNull();
  const userId = created.data.user!.id;
  accounts.push(userId);
  localSql(`begin;
select private.ensure_base_teams('${orgId}'::uuid);
insert into public.memberships(org_id,user_id,status)
  values('${orgId}'::uuid,'${userId}'::uuid,'approved');
update public.profiles set approved_at=now(), profile_completed_at=now()
  where user_id='${userId}'::uuid;
${role.pastor ? `insert into public.pastor_access(org_id,user_id) values('${orgId}'::uuid,'${userId}'::uuid);` : ""}
commit;`);
  if (role.pastor) return { email, userId };
  const teams = await service
    .from("teams")
    .select("id")
    .eq("org_id", orgId)
    .eq("area_key", role.team)
    .single();
  expect(teams.error).toBeNull();
  const saved = await asAdmin.rpc("save_member_access", {
    p_org: orgId,
    p_user: userId,
    p_person: null,
    p_special: null,
    p_areas: [{ team: teams.data!.id, level: role.level }],
  });
  expect(saved.error).toBeNull();
  return { email, userId };
}

/** Destinations of the menu as this viewport shows it: bar or sidebar + «Más». */
async function visibleMenu(page: Page) {
  const fromNav = async () =>
    page
      .locator("nav a[href]")
      .evaluateAll((links) =>
        links.map((a) => (a as HTMLAnchorElement).getAttribute("href") ?? ""),
      );
  await page.goto("/inicio");
  // El menú del sidebar se arma en el cliente: useNavContext arranca en
  // «loading» y navigationFor devuelve la navegación vacía hasta que resuelve
  // sesión y permisos. Leerlo en el primer render ve un menú a medias (sin
  // Inicio, Bandeja ni Cronograma) y el recorrido compara contra un menú falso.
  await expect(page.locator("nav a[href]:visible").first()).toBeVisible();
  const bar = await fromNav();
  await page.goto("/mas");
  const more = await page
    .locator("main a[href]")
    .evaluateAll((links) =>
      links.map((a) => (a as HTMLAnchorElement).getAttribute("href") ?? ""),
    );
  const hrefs = [...bar, ...more].map((href) => href.split("?")[0]);
  const wanted = hrefs.filter((href) => menuHrefs.has(href));
  // «En vivo» appears only on a meeting day; the fixture org has no meetings.
  return [...new Set(wanted)].sort();
}

const technicalWording =
  /\b(undefined|NaN|uuid|rpc|supabase|postgres|stack trace|digest)\b|\[object|null\b/i;

const accounts: string[] = [];
test.afterEach(() => releaseResponsibleSeats(accounts.splice(0)));

for (const role of roles) {
  test(`${role.key}: ve su menú y cada pantalla abre sin error`, async ({
    page,
  }, testInfo) => {
    const { email } = await createAccount(role);
    await login(page, email, process.env.E2E_TEST_PASSWORD!);

    if (testInfo.project.name.startsWith("mobile")) {
      const links = page
        .getByRole("navigation", { name: "Navegación móvil" })
        .getByRole("link");
      const expected = ["/inicio", "/bandeja", role.workHref, "/mas"];
      await expect(links).toHaveCount(expected.length);
      for (const [index, href] of expected.entries()) {
        await expect(links.nth(index)).toHaveAttribute("href", href);
      }
    }
    const menu = await visibleMenu(page);
    expect(menu).toEqual([...role.menu].sort());

    // The presentation: from «Más» on the phone, from the end of the sidebar on
    // a computer. It has no menu of the app, so it brings its own way back.
    await page.goto(
      testInfo.project.name.startsWith("mobile") ? "/mas" : "/inicio",
    );
    await page.getByRole("link", { name: "Conocé Crono US" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: /La reunión la hacemos/ }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Volver a la app" }).click();
    await expect(page).toHaveURL(/\/mas$/);

    // DECISIONS 10/12/2026 (#368): «Calendario» is no longer a menu entry but
    // the other view of «Reuniones»; it must still open for every role.
    for (const href of [...menu, "/calendario"]) {
      const response = await page.goto(href);
      expect(response?.status(), href).toBeLessThan(400);
      const main = page.locator("main").first();
      await expect(main, href).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "No encontramos esta página" }),
        `${href} no debe dar «No encontramos esta página»`,
      ).toHaveCount(0);
      await expect(
        page.getByRole("heading", { level: 1 }).first(),
      ).toBeVisible();
      const text = (await main.innerText()).trim();
      expect(text.length, `${href} no debe estar vacía`).toBeGreaterThan(20);
      expect(text, `${href} no debe filtrar jerga técnica`).not.toMatch(
        technicalWording,
      );
      expect(text, `${href}: «equipo», no «área»`).not.toMatch(
        /\bÁreas?\b|\báreas?\b/,
      );
      if (testInfo.project.name.startsWith("mobile")) {
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        expect(
          overflow,
          `${href} no debe desbordar en el celular`,
        ).toBeLessThanOrEqual(1);
      }
    }
    await page.context().clearCookies();
  });
}

test("la presentación, sin cuenta, dice cómo instalar la app en ese celular", async ({
  page,
}, testInfo) => {
  const phone = testInfo.project.name.startsWith("mobile");
  await page.goto("/conoce#integrante");
  const next = page.locator("#next");
  for (let i = 0; i < 6 && (await next.innerText()) !== "Ver otro rol"; i++) {
    const done = page.locator("#bars .on");
    const seen = await done.count();
    await next.click();
    await expect(done).toHaveCount(seen + 1);
  }
  const install = page.getByRole("heading", { name: "Tenela a mano" });
  await expect(install).toHaveCount(phone ? 1 : 0);
  if (phone) {
    await expect(page.getByText("Abrí Crono US en Safari")).toBeVisible();
    await page.getByRole("button", { name: "Tengo un Android" }).click();
    await expect(page.getByText("Abrí Crono US en Chrome")).toBeVisible();
  }
  await page.getByRole("link", { name: "Entrar a Crono US" }).click();
  await expect(page).toHaveURL(/\/ingresar/);
});
