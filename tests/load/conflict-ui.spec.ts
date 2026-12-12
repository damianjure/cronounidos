import { test, expect, type Browser, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { focusMove } from "../helpers/mobile-editor";
import {
  ROLE,
  block,
  call,
  ensureFixture,
  localStack,
  meta,
  mintToken,
  psql,
  psqlAsync,
  publishedMeeting,
  rpcClient,
  sessionCookie,
  type Fixture,
  type LoadUser,
} from "../../scripts/load/lib.mjs";

// What the person who LOSES a concurrent write actually sees in the browser.
// Observational: records messages and timings; local Supabase + local app only.
const OUT = process.env.LOAD_UI_OUT ?? "/tmp/crono-conflict-ui.json";
const stack = localStack();
const observed: Record<string, unknown> = {};
let fx: Fixture;

test.beforeAll(async () => {
  fx = await ensureFixture(stack, 10);
});
test.afterAll(() => writeFileSync(OUT, JSON.stringify(observed, null, 2)));

async function pageAs(browser: Browser, user: LoadUser, baseURL: string) {
  const context = await browser.newContext({ baseURL });
  const cookie = await sessionCookie(stack, user, mintToken(stack, user));
  await context.addCookies(
    cookie.split("; ").map((pair) => {
      const at = pair.indexOf("=");
      return {
        name: pair.slice(0, at),
        value: pair.slice(at + 1),
        domain: new URL(baseURL).hostname,
        path: "/",
      };
    }),
  );
  return context.newPage();
}

const names = (page: Page) =>
  page.locator(".editor-block .block-select strong").allTextContents();

async function draftMeeting(title: string) {
  const admin = rpcClient(stack, mintToken(stack, fx.users[ROLE.admin]));
  const created = await call(admin, "create_editor_meeting", {
    p_org: fx.org,
    p_metadata: meta(title),
    p_template: null,
  });
  await call(admin, "save_editor_snapshot", {
    p_meeting: created.meetingId,
    p_expected_version: created.version,
    p_metadata: meta(title),
    p_blocks: ["A", "B", "C"].map((n) => block(n)),
  });
  return created.meetingId as string;
}

test("editor: dos planificadores guardan la misma versión", async ({
  browser,
  baseURL,
}) => {
  const id = await draftMeeting("Conflicto UI editor");
  const [a, b] = await Promise.all(
    ROLE.planners
      .slice(0, 2)
      .map((i) => pageAs(browser, fx.users[i], baseURL!)),
  );
  for (const p of [a, b]) {
    await p.goto(`/cronograma/${id}`);
    await expect.poll(() => names(p)).toEqual(["A", "B", "C"]);
  }
  await focusMove(a, "Mover A abajo");
  await expect(
    a.getByText("Borrador guardado", { exact: false }),
  ).toBeVisible();
  const t0 = Date.now();
  await focusMove(b, "Mover C arriba");
  const notice = b.locator(".notice.error");
  await expect(notice).toBeVisible({ timeout: 15_000 });
  // Regression: production used to show "Minified React error #441" here.
  await expect(notice).toContainText("Otra persona modificó la reunión");
  observed.editorPerdedor = {
    message: (await notice.textContent())?.trim(),
    ms: Date.now() - t0,
    blocksAfterRollback: await names(b),
    winnerBlocks: await names(a),
  };
});

test("editor: guardar mientras otra transacción retiene la reunión", async ({
  browser,
  baseURL,
}) => {
  const id = await draftMeeting("Bloqueo UI editor");
  const page = await pageAs(browser, fx.users[ROLE.planners[0]], baseURL!);
  await page.goto(`/cronograma/${id}`);
  await expect.poll(() => names(page)).toEqual(["A", "B", "C"]);
  const result: Record<string, unknown> = {};
  for (const [hold, move] of [
    [3, "Mover A abajo"],
    [12, "Mover C arriba"],
  ] as const) {
    const holder = psqlAsync(
      stack,
      `begin; select 1 from public.meetings where id='${id}' for update; select pg_sleep(${hold}); commit;`,
    );
    await page.waitForTimeout(300);
    const t0 = Date.now();
    await focusMove(page, move);
    const ok = page.getByText("Borrador guardado", { exact: false });
    const error = page.locator(".notice.error");
    await expect(ok.or(error).first()).toBeVisible({ timeout: 25_000 });
    result[`retencion${hold}s`] = {
      ms: Date.now() - t0,
      saved: await ok.isVisible(),
      message: (await error.isVisible())
        ? (await error.textContent())?.trim()
        : null,
    };
    await holder;
    await page.reload();
  }
  observed.editorBloqueo = result;
});

test("confirmaciones: la misma persona responde desde dos pestañas", async ({
  browser,
  baseURL,
}) => {
  const admin = rpcClient(stack, mintToken(stack, fx.users[ROLE.admin]));
  const member = fx.users[ROLE.firstMember];
  const m = await publishedMeeting(
    stack,
    fx,
    admin,
    "Conflicto UI confirmación",
    2,
    [member],
  );
  const [a, b] = await Promise.all(
    [1, 2].map(() => pageAs(browser, member, baseURL!)),
  );
  for (const p of [a, b])
    await p.goto(`/respuestas?tab=confirmar&meeting=${m.meetingId}`);
  // Earlier runs leave pending rows for this member: act on this meeting's only.
  const answer = async (p: Page, name: string) => {
    await p
      .locator(`#respuesta-${m.meetingId}`)
      .getByRole("button", { name, exact: true })
      .click();
    await p.getByRole("button", { name: "Sí, confirmo", exact: true }).click();
  };
  await answer(a, "Confirmar");
  await expect(a).toHaveURL(/ok=1/);
  await answer(b, "No puedo");
  await expect(b).toHaveURL(/[?&](error|ok)=/);
  // Next.js also renders an empty role=alert route announcer; read the notice.
  const alert = b.locator("p.notice[role=alert]");
  await expect(alert).toBeVisible();
  observed.confirmacionPerdedor = {
    message: (await alert.textContent())?.trim(),
    url: b.url().replace(/^https?:\/\/[^/]+/, ""),
    finalStatus: psql(
      stack,
      `select status from public.assignments where meeting_id='${m.meetingId}' and person_id='${member.personId}'`,
    ),
  };
});

test("en vivo: dos pantallas de quien controla avanzan casi a la vez", async ({
  browser,
  baseURL,
}) => {
  const admin = rpcClient(stack, mintToken(stack, fx.users[ROLE.admin]));
  const m = await publishedMeeting(
    stack,
    fx,
    admin,
    "Conflicto UI en vivo",
    6,
    [],
  );
  // Only Admin or the Programa lead starts, and only the holder advances.
  await call(admin, "transition_live", {
    p_meeting: m.meetingId,
    p_version: 0,
    p_request: randomUUID(),
    p_command: "start",
  });
  const [a, b] = await Promise.all(
    [1, 2].map(() => pageAs(browser, fx.users[ROLE.admin], baseURL!)),
  );
  for (const p of [a, b]) await p.goto(`/en-vivo/${m.meetingId}`);
  const press = (p: Page) =>
    p
      .getByRole("button", { name: /^(Finalizar y avanzar|Siguiente: .+)$/ })
      .click();
  await Promise.all([press(a), press(b)]);
  await a.waitForTimeout(3000);
  const alerts = async (p: Page) =>
    (await p.getByRole("alert").allTextContents())
      .map((t) => t.trim())
      .filter(Boolean);
  observed.enVivoDosOperadores = {
    operadorA: await alerts(a),
    operadorB: await alerts(b),
    advancedTimes: Number(
      psql(
        stack,
        `select count(*) from private.meeting_live_events where meeting_id='${m.meetingId}' and command<>'start'`,
      ),
    ),
  };
});

test("editor: duplicar después de perder el permiso muestra el motivo", async ({
  browser,
  baseURL,
}) => {
  const id = await draftMeeting("Duplicar sin permiso UI");
  const planner = fx.users[ROLE.planners[2]];
  const page = await pageAs(browser, planner, baseURL!);
  await page.goto(`/cronograma/${id}`);
  await expect.poll(() => names(page)).toEqual(["A", "B", "C"]);
  const grant = `from public.permission_grants where org_id='${fx.org}' and subject_user_id='${planner.id}' and permission='plan' and team_id is null`;
  psql(stack, `delete ${grant}`);
  try {
    await page.getByText("Duplicar reunión", { exact: true }).click();
    await page
      .getByRole("button", { name: "Duplicar", exact: true })
      .click();
    const notice = page
      .getByRole("dialog", { name: "Duplicar reunión" })
      .getByRole("alert");
    await expect(notice).toBeVisible({ timeout: 15_000 });
    // Regression: production hid this behind "Minified React error #441".
    // The access check (editorContext) answers before the RPC does.
    await expect(notice).toContainText("Necesitás un perfil Editor");
    observed.duplicarSinPermiso = {
      message: (await notice.textContent())?.trim(),
    };
  } finally {
    psql(
      stack,
      `insert into public.permission_grants(org_id,subject_user_id,permission) values('${fx.org}','${planner.id}','plan') on conflict do nothing`,
    );
  }
});
