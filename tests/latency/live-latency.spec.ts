import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";

// Baseline for Roadmap v2 / V2-0: how long after the operator presses
// "Finalizar y avanzar" does each viewer's screen show the next activity.
// Local Supabase only; every browser shares one clock, so timestamps compare.
const email = "e2e-admin@cronounidos.invalid";
const VIEWERS = Number(process.env.LATENCY_VIEWERS ?? 8);
const ROUNDS = Number(process.env.LATENCY_ROUNDS ?? 10);
const OUT = process.env.LATENCY_OUT ?? "/tmp/crono-latency.json";

async function login(page: Page) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

function stats(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (p: number) =>
    sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
  return {
    n: sorted.length,
    min: Math.round(sorted[0]),
    p50: Math.round(at(0.5)),
    p95: Math.round(at(0.95)),
    max: Math.round(sorted[sorted.length - 1]),
  };
}

function watchHeading(page: Page, expected: string) {
  return page.evaluate(
    (text) =>
      new Promise<number>((resolve) => {
        const matches = () =>
          document.querySelector('[aria-label="Actividad en curso"] h2')
            ?.textContent === text;
        if (matches()) return resolve(Date.now());
        const id = setInterval(() => {
          if (matches()) {
            clearInterval(id);
            resolve(Date.now());
          }
        }, 5);
      }),
    expected,
  );
}

test("latencia en vivo: avance del operador hasta cada pantalla", async ({
  page: operator,
  browser,
}) => {
  test.setTimeout(300_000);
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
  const metadata = {
    title: "Latencia en vivo",
    date: "2029-11-04",
    startLocalTime: "18:00",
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
  const meeting = snapshotSchema.parse(created.data);
  const published = await client.rpc("publish_editor_snapshot", {
    p_meeting: meeting.meetingId,
    p_expected_version: meeting.version,
    p_metadata: metadata,
    p_blocks: Array.from({ length: ROUNDS + 2 }, (_, i) => ({
      ...emptyBlock(`Bloque ${i + 1}`),
      durationSeconds: 600,
    })),
  });
  expect(published.error).toBeNull();

  // Independent Realtime subscriber: when does the database change reach a
  // client, before the console's own jitter and refetch?
  const events: number[] = [];
  await client.realtime.setAuth(auth.data.session!.access_token);
  await new Promise<void>((resolve, reject) => {
    client
      .channel(`latency:${meeting.meetingId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "meeting_live_state",
          filter: `meeting_id=eq.${meeting.meetingId}`,
        },
        () => events.push(Date.now()),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") resolve();
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT")
          reject(new Error(`Realtime ${status}`));
      });
  });

  await login(operator);
  await operator.goto(`/en-vivo/${meeting.meetingId}`);
  await operator.evaluate(() => {
    document.addEventListener(
      "click",
      () => ((window as unknown as { __tc: number }).__tc = Date.now()),
      true,
    );
  });
  const viewers: Page[] = [];
  for (let i = 0; i < VIEWERS; i++) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await login(page);
    await page.goto(`/en-vivo/${meeting.meetingId}`);
    viewers.push(page);
  }
  await operator
    .getByRole("button", {
      name: "Iniciar reunión y primera actividad",
      exact: true,
    })
    .click();
  await operator
    .getByRole("button", { name: "Confirmar inicio", exact: true })
    .click();
  for (const page of [operator, ...viewers])
    await expect(
      page.locator('[aria-label="Actividad en curso"] h2'),
    ).toHaveText("Bloque 1", { timeout: 20_000 });
  await operator.waitForTimeout(3000);

  const viewerMs: number[] = [];
  const operatorMs: number[] = [];
  const eventMs: number[] = [];
  const afterEventMs: number[] = [];
  for (let round = 1; round <= ROUNDS; round++) {
    const expected = `Bloque ${round + 1}`;
    const watchers = viewers.map((page) => watchHeading(page, expected));
    const operatorWatch = watchHeading(operator, expected);
    await operator
      .getByRole("button", { name: "Finalizar y avanzar", exact: true })
      .click();
    const tc = await operator.evaluate(
      () => (window as unknown as { __tc: number }).__tc,
    );
    const operatorDone = await operatorWatch;
    const viewerDone = await Promise.all(watchers);
    const event = events.find((ts) => ts >= tc);
    operatorMs.push(operatorDone - tc);
    for (const done of viewerDone) {
      viewerMs.push(done - tc);
      if (event) afterEventMs.push(done - event);
    }
    if (event) eventMs.push(event - tc);
    await operator.waitForTimeout(1500);
  }

  const report = {
    date: new Date().toISOString(),
    scope:
      "Local: Next.js en producción + Supabase local en una sola máquina, sin red real.",
    viewers: VIEWERS,
    rounds: ROUNDS,
    operatorMs: stats(operatorMs),
    realtimeEventMs: stats(eventMs),
    viewerMs: stats(viewerMs),
    afterEventMs: stats(afterEventMs),
  };
  writeFileSync(OUT, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  expect(viewerMs.length).toBe(VIEWERS * ROUNDS);
});
