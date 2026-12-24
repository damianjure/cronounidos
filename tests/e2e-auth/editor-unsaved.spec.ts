import { test, expect, type Page } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { emptyBlock } from "../../src/lib/editor/model";

// Unsaved work in the meeting editor, at a phone's width: the system Back asks
// before leaving, and the local copy keeps working while a notice is open.
const email = "e2e-admin@cronounidos.invalid";
const leaveQuestion = "¿Salir de la reunión?";

test.use({ viewport: { width: 360, height: 740 } });

async function login(page: Page) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

/** A draft of its own with two activities, one of them with a person on it. */
async function createMeeting(title: string) {
  const client = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const session = await client.auth.signInWithPassword({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
  });
  expect(session.error).toBeNull();
  const membership = await client
    .from("memberships")
    .select("org_id")
    .eq("user_id", session.data.user!.id)
    .eq("status", "approved")
    .single();
  expect(membership.error).toBeNull();
  // The fixture has no people until another spec adds them: bring our own.
  const person = await client
    .from("people")
    .insert({
      org_id: membership.data!.org_id,
      first_name: "Editor",
      last_name: "Ficticia",
    })
    .select("id")
    .single();
  expect(person.error).toBeNull();
  const metadata = {
    title,
    date: "2027-03-14",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const created = await client.rpc("create_editor_meeting", {
    p_org: membership.data!.org_id,
    p_metadata: metadata,
    p_template: null,
  });
  expect(created.error).toBeNull();
  const id: string = created.data.meetingId;
  const first = {
    ...emptyBlock("A"),
    responsibles: [
      {
        assignmentId: null,
        personId: person.data!.id,
        teamId: null,
        roleId: null,
      },
    ],
  };
  const saved = await client.rpc("save_editor_snapshot", {
    p_meeting: id,
    p_expected_version: created.data.version,
    p_metadata: metadata,
    p_blocks: [first, emptyBlock("B")],
  });
  expect(saved.error).toBeNull();
  const storedTitle = async () => {
    const snapshot = await client.rpc("get_editor_snapshot", { p_meeting: id });
    expect(snapshot.error).toBeNull();
    return snapshot.data.metadata.title as string;
  };
  return { id, storedTitle };
}

/**
 * Holds every save, so what was typed stays unsaved while the test acts.
 * Releasing lets the held saves through, or drops them.
 */
async function holdSaves(page: Page, id: string) {
  let release!: (outcome: "send" | "drop") => void;
  const gate = new Promise<"send" | "drop">((resolve) => {
    release = resolve;
  });
  // The route stays in place: removing it lets a held request go by itself,
  // and the handler would then answer it a second time.
  let holding = true;
  await page.route(`**/cronograma/${id}`, async (route) => {
    if (!holding || !route.request().headers()["next-action"])
      return route.fallback();
    if ((await gate) === "drop") await route.abort();
    else await route.fallback();
  });
  return (outcome: "send" | "drop" = "send") => {
    holding = false;
    release(outcome);
  };
}

/** In-app navigation, as tapping through the app does. */
async function open(page: Page, path: string) {
  await page.evaluate(
    (href) =>
      (
        window as unknown as { next: { router: { push(href: string): void } } }
      ).next.router.push(href),
    path,
  );
  await expect(page).toHaveURL(new RegExp(`${path}$`));
}

const titleField = (page: Page) => page.getByLabel("Título", { exact: true });
async function retitle(page: Page, value: string) {
  if (!(await titleField(page).isVisible()))
    await page.locator("details.editor-metadata > summary").click();
  await titleField(page).fill(value);
}
const savedStatus = (page: Page) =>
  page.locator(".editor-save-status").filter({ hasText: /^Guardado$/ });
const question = (page: Page) =>
  page.getByRole("alertdialog", { name: leaveQuestion });
test("atrás con cambios sin guardar pregunta, y guardado alcanza con un atrás", async ({
  page,
}, testInfo) => {
  const { id } = await createMeeting("Atrás E2E ficticia");
  await login(page);
  await page.goto("/cronograma");
  await open(page, `/cronograma/${id}`);

  const release = await holdSaves(page, id);
  await retitle(page, "Sin guardar");
  // A sheet closes with Back without the question, even with changes pending.
  // Opened right away: an open sheet keeps the autosave from starting.
  await page.locator(".editor-block .block-select").first().click();
  const sheet = page.getByRole("dialog", { name: "Editar actividad" });
  await expect(sheet).toBeVisible();
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await expect(question(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/cronograma/${id}$`));

  // With it closed, Back asks; «Seguir editando» stays and keeps what was typed.
  await page.goBack();
  await expect(question(page)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("back-question.png") });
  await question(page).getByRole("button", { name: "Seguir editando" }).click();
  await expect(question(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/cronograma/${id}$`));
  await expect(titleField(page)).toHaveValue("Sin guardar");

  // It asks again the next time; «Salir» leaves.
  await page.goBack();
  await question(page).getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL(/\/cronograma$/);
  await release("drop");

  // Saved: a single Back, with no question.
  await open(page, `/cronograma/${id}`);
  await retitle(page, "Ya guardada");
  await expect(savedStatus(page).first()).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(500);
  // Dropping the guard entry leaves the screen as it was.
  await expect(titleField(page)).toHaveValue("Ya guardada");
  await page.goBack();
  await expect(page).toHaveURL(/\/cronograma$/);
  await expect(question(page)).toHaveCount(0);
});
