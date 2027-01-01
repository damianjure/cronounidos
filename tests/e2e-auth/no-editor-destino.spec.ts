import { test, expect, type Page } from "../helpers/local-browser";
import { releaseResponsibleSeats } from "../helpers/release-seats";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { localPostgresEnvironment } from "../../scripts/lib/local-postgres.mjs";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";

// Quien no edita llega a /cronograma/:id sin un notFound() tardío: ve la vista
// de consulta en el lugar, o «No encontramos» ya en el HTML del servidor (no
// solo en el payload RSC, que obliga a hidratar: ~1,4 s con CPU ×4).
const adminEmail = "e2e-admin@cronounidos.invalid";
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const missing = "No encontramos esta reunión";

type Account = {
  key: string;
  edits: boolean;
  /** Reads a draft without editing it (DECISIONS: «Borrador para Responsables»). */
  readsDraft?: boolean;
  team?: "music" | "program";
  level?: "responsible" | "collaborator";
  grant?: "read_agenda";
};
const accounts: Account[] = [
  { key: "integrante", edits: false, team: "music", level: "collaborator" },
  {
    key: "responsable",
    edits: false,
    readsDraft: true,
    team: "music",
    level: "responsible",
  },
  { key: "consulta", edits: false, grant: "read_agenda" },
  { key: "programa", edits: true, team: "program", level: "responsible" },
];

function sql(query: string) {
  const db = process.env.E2E_DB_URL!;
  if (!/127\.0\.0\.1:54322\/postgres/.test(db))
    throw new Error("Solo Supabase local.");
  execFileSync(
    "psql",
    ["--no-psqlrc", db, "-v", "ON_ERROR_STOP=1", "-q", "-c", query],
    {
      stdio: "pipe",
      env: localPostgresEnvironment(db),
    },
  );
}
async function login(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

test("no edita: consulta en el lugar o «No encontramos» como HTML, sin notFound() tardío", async ({
  page,
}, info) => {
  const url = process.env.E2E_SUPABASE_URL!;
  const password = process.env.E2E_TEST_PASSWORD!;
  const admin = createClient(url, process.env.E2E_PUBLISHABLE_KEY!, options);
  const signed = await admin.auth.signInWithPassword({
    email: adminEmail,
    password,
  });
  expect(signed.error).toBeNull();
  const membership = await admin
    .from("memberships")
    .select("org_id")
    .eq("user_id", signed.data.user!.id)
    .single();
  const orgId = membership.data!.org_id as string;
  sql(`select private.ensure_base_teams('${orgId}'::uuid)`);
  const metadata = (title: string) => ({
    title,
    date: "2030-04-07",
    startLocalTime: "18:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  });
  const create = async (title: string, publish: boolean) => {
    const made = await admin.rpc("create_editor_meeting", {
      p_org: orgId,
      p_metadata: metadata(title),
      p_template: null,
    });
    expect(made.error).toBeNull();
    const meeting = snapshotSchema.parse(made.data);
    if (publish) {
      const done = await admin.rpc("publish_editor_snapshot", {
        p_meeting: meeting.meetingId,
        p_expected_version: meeting.version,
        p_metadata: metadata(title),
        p_blocks: ["Apertura", "Cierre"].map((n) => ({
          ...emptyBlock(n),
          durationSeconds: 600,
        })),
      });
      expect(done.error).toBeNull();
    }
    return meeting.meetingId;
  };
  const tag = `${info.project.name} ${Date.now()}`;
  const published = await create(`Publicada ${tag}`, true);
  const draft = await create(`Borrador ${tag}`, false);
  const service = createClient(url, process.env.E2E_SERVICE_ROLE_KEY!, options);
  const created: string[] = [];
  try {
    for (const account of accounts) {
      const email = `e2e-dest-${account.key}-${randomUUID()}@cronounidos.invalid`;
      const user = await service.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { display_name: `Destino ${account.key}` },
      });
      expect(user.error).toBeNull();
      const userId = user.data.user!.id;
      created.push(userId);
      sql(`begin;
insert into public.memberships(org_id,user_id,status) values('${orgId}','${userId}','approved');
update public.profiles set org_id='${orgId}', approved_at=now(), profile_completed_at=now() where user_id='${userId}';
${account.grant ? `insert into public.permission_grants(org_id,subject_user_id,permission) values('${orgId}','${userId}','${account.grant}');` : ""}
commit;`);
      if (account.team) {
        const team = await service
          .from("teams")
          .select("id")
          .eq("org_id", orgId)
          .eq("area_key", account.team)
          .single();
        const saved = await admin.rpc("save_member_access", {
          p_org: orgId,
          p_user: userId,
          p_person: null,
          p_special: null,
          p_areas: [{ team: team.data!.id, level: account.level }],
        });
        expect(saved.error).toBeNull();
      }
      await login(page, email);
      // Reunión publicada: quien no edita queda en la vista de consulta, en el lugar.
      const response = await page.goto(`/cronograma/${published}`);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(new RegExp(`/cronograma/${published}$`));
      await expect(page.locator("body")).not.toContainText(missing);
      await expect(
        page.getByRole("region", { name: "Actividades" }),
      ).toHaveCount(account.edits ? 0 : 1);
      // Borrador que esa persona no ve: «No encontramos» ya en el HTML del servidor.
      const hidden = await page.goto(`/cronograma/${draft}`);
      const html = await hidden!.text();
      if (account.edits) {
        expect(html).not.toContain(`<h1>${missing}</h1>`);
      } else if (account.readsDraft) {
        expect(html).not.toContain(`<h1>${missing}</h1>`);
        await expect(
          page.getByText(
            "Borrador: puede cambiar hasta que Coordinación lo publique.",
          ),
        ).toBeVisible();
        await expect(
          page.getByRole("button", { name: /^(Guardar|Publicar|Agregar)/ }),
        ).toHaveCount(0);
        await expect(page.getByRole("link", { name: /^Editar/ })).toHaveCount(
          0,
        );
      } else {
        expect(html).toContain(`<h1>${missing}</h1>`);
        await expect(
          page.getByRole("heading", { name: missing }),
        ).toBeVisible();
      }
      // La ruta de Personas con un borrador invisible: lo mismo.
      if (!account.edits && account.key !== "responsable") {
        const personas = await page.goto(`/cronograma/${draft}/personas`);
        const body = await personas!.text();
        expect(body).toMatch(
          /<h1>(No encontramos esta reunión|No tenés acceso a esto)<\/h1>/,
        );
      }
    }
  } finally {
    releaseResponsibleSeats(created);
    for (const id of created) await service.auth.admin.deleteUser(id);
  }
});
