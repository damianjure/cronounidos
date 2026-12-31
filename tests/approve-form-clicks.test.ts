import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { build } from "vite";

// «¿Es Ana Ficticia?» is answered with a click, and the answer travels in
// hidden fields: only a real browser shows what ends up being sent. Skipped
// when Chrome is not installed, like tests/invalid-fields.test.ts.
const org = "00000000-0000-4000-8000-000000000001";
const user = "00000000-0000-4000-8000-000000000002";
const sound = "00000000-0000-4000-8000-000000000003";
const program = "00000000-0000-4000-8000-000000000004";
const ana = "00000000-0000-4000-8000-000000000005";

const setup = {
  orgId: org,
  userId: user,
  entering: true,
  teams: [
    { id: sound, name: "Sonido", area_key: null },
    { id: program, name: "Coordinación", area_key: "program" },
  ],
  levels: {},
  special: null,
  pastor: false,
  archivedRoles: [],
  people: [{ id: ana, name: "Ana Ficticia" }],
  linked: null,
  matches: [
    { id: ana, name: "Ana Ficticia", reason: "name", teamIds: [sound] },
  ],
};

let browser: Browser | null = null;
let page: Page;
let script = "";
let pageErrors: string[] = [];
beforeAll(async () => {
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
  } catch {
    return;
  }
  page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const built = await build({
    configFile: false,
    logLevel: "silent",
    resolve: { alias: { "@": resolve("src") } },
    define: { "process.env.NODE_ENV": JSON.stringify("development") },
    build: {
      write: false,
      minify: false,
      lib: {
        entry: resolve("tests/helpers/approve-form-page.tsx"),
        formats: ["iife"],
        name: "approveFormPage",
      },
    },
  });
  const [result] = Array.isArray(built) ? built : [built];
  if (!("output" in result)) throw Error("The form was not bundled");
  script = result.output[0].code;
}, 60_000);
afterAll(async () => {
  await browser?.close();
});
beforeEach((ctx) => {
  if (!browser) ctx.skip();
});

const show = async (changes: object = {}) => {
  pageErrors = [];
  await page.goto("about:blank");
  // Next gives its own modules a `process` in the browser; here nobody does.
  await page.setContent(
    '<script>window.process = { env: {} }</script><div id="root"></div>',
  );
  await page.addScriptTag({ content: script });
  expect(pageErrors).toEqual([]);
  await page.evaluate(
    (props) =>
      (window as unknown as { showForm: (p: object) => void }).showForm(props),
    { ...setup, ...changes },
  );
};
const click = (name: string) =>
  page.getByRole("button", { name, exact: true }).click();
const sent = () =>
  page.evaluate(
    () => (window as unknown as { sent: Record<string, string>[] }).sent,
  );
const waitForSends = (count: number) =>
  page.waitForFunction(
    (n) => (window as unknown as { sent: unknown[] }).sent.length === n,
    count,
  );

it("«Sí, aprobar» sends the matched person with that person's team", async () => {
  await show();
  await click("Sí, aprobar");
  await waitForSends(1);
  const [form] = await sent();
  expect(form).toMatchObject({
    userId: user,
    personId: ana,
    [`area:${sound}`]: "collaborator",
    special: "",
    pastor: "",
  });
  expect(form).not.toHaveProperty(`area:${program}`);
});

it("«No, es otra persona» asks for the team and links nobody", async () => {
  await show();
  await click("No, es otra persona");
  expect(await sent()).toEqual([]);
  await click("Coordinación");
  await click("Aprobar");
  await waitForSends(1);
  const [form] = await sent();
  expect(form).toMatchObject({
    personId: "",
    [`area:${program}`]: "collaborator",
  });
  expect(form).not.toHaveProperty(`area:${sound}`);
});

it("a refused «Sí» leaves nothing behind when the answer becomes «No»", async () => {
  await show({ refuse: "No se pudo guardar." });
  await click("Sí, aprobar");
  await page.getByText("No se pudo guardar.").waitFor();
  await click("No, es otra persona");
  await click("Coordinación");
  await click("Aprobar");
  await waitForSends(2);
  const form = (await sent())[1];
  expect(form.personId).toBe("");
  expect(form).not.toHaveProperty(`area:${sound}`);
});

it("a match in Coordinación is shown before it is approved", async () => {
  await show({
    matches: [{ ...setup.matches[0], teamIds: [program] }],
  });
  await click("Sí, es la misma persona");
  expect(await sent()).toEqual([]);
  const team = page.getByRole("button", { name: "Coordinación", exact: true });
  expect(await team.getAttribute("aria-pressed")).toBe("true");
  await click("Aprobar");
  await waitForSends(1);
  expect((await sent())[0]).toMatchObject({
    personId: ana,
    [`area:${program}`]: "collaborator",
  });
});

it("only an account coming back says so when it is sent", async () => {
  await show({ readmit: true, matches: [] });
  await click("Aprobar");
  await page.getByText("Elegí al menos un equipo").waitFor();
  expect(await sent()).toEqual([]);
  await click("Sonido");
  await click("Aprobar");
  await waitForSends(1);
  expect((await sent())[0]).toMatchObject({
    readmit: "1",
    [`area:${sound}`]: "collaborator",
  });
  await show({ matches: [] });
  await click("Sonido");
  await click("Aprobar");
  await waitForSends(1);
  expect((await sent())[0]).not.toHaveProperty("readmit");
});
