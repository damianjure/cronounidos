import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import ts from "typescript";

// The module as the browser runs it: types out, functions on the page.
const script = ts
  .transpileModule(readFileSync("src/lib/invalid-fields.ts", "utf8"), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
    },
  })
  .outputText.replace(/^export /gm, "");

// Runs in a real Chrome: the browser decides what is invalid and when.
// Skipped when Chrome is not installed, like the design collector's suite.
let browser: Browser | null = null;
let page: Page;
beforeAll(async () => {
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
    page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  } catch {
    browser = null;
  }
});
afterAll(async () => {
  await browser?.close();
});
beforeEach((ctx) => {
  if (!browser) ctx.skip();
});

const load = async (html: string) => {
  // A new document each time: the listeners of the last test must not stay.
  await page.goto("about:blank");
  await page.setContent(html);
  await page.addScriptTag({ content: script });
  await page.evaluate("watchInvalidFields()");
};
const loadForm = (fields: string) =>
  load(
    `<form onsubmit="event.preventDefault();window.sent=true">${fields}<button>Guardar</button></form>`,
  );
const submit = () => page.getByRole("button", { name: "Guardar" }).click();
const errors = () => page.locator(".field-error").allInnerTexts();
const sent = () =>
  page.evaluate(() => Boolean((window as unknown as { sent?: boolean }).sent));
const focused = () =>
  page.evaluate(() => document.activeElement?.getAttribute("name"));

describe("required fields left empty", () => {
  it("says it next to every empty field, focuses the first and does not send", async () => {
    await loadForm(`
      <label class="field">Título<input name="title" required></label>
      <label class="field">Artista<input name="artist"></label>
      <label class="field">Nota<textarea name="body" required></textarea></label>`);
    await submit();
    expect(await errors()).toEqual([
      "Completá este campo.",
      "Completá este campo.",
    ]);
    expect(await focused()).toBe("title");
    expect(await sent()).toBe(false);
    const title = page.locator("[name=title]");
    expect(await title.getAttribute("aria-invalid")).toBe("true");
    const id = await title.getAttribute("aria-describedby");
    expect(await page.locator(`[id="${id}"]`).innerText()).toBe(
      "Completá este campo.",
    );
    expect(await page.locator("[name=artist][aria-invalid]").count()).toBe(0);
  });

  it("suppresses the browser's own bubble", async () => {
    await loadForm(`<input name="title" required>`);
    const prevented = await page.evaluate(() => {
      let value = false;
      document.addEventListener(
        "invalid",
        (event) => {
          value = event.defaultPrevented;
        },
        true,
      );
      document.querySelector("form")?.reportValidity();
      return value;
    });
    expect(prevented).toBe(true);
  });

  it("goes away while writing, keeps the field's own hint and then sends", async () => {
    await loadForm(
      `<label class="field">Nombre<input name="name" required aria-describedby="hint"><span id="hint">Como te conocen</span></label>`,
    );
    await submit();
    await submit();
    expect(await errors()).toEqual(["Completá este campo."]);
    const name = page.locator("[name=name]");
    expect(await name.getAttribute("aria-describedby")).toMatch(/^hint .+/);
    await name.pressSequentially("A");
    expect(await errors()).toEqual([]);
    expect(await name.getAttribute("aria-invalid")).toBeNull();
    expect(await name.getAttribute("aria-describedby")).toBe("hint");
    await submit();
    expect(await sent()).toBe(true);
  });

  it("says it once for a box, a group of options and a list", async () => {
    await loadForm(`
      <label class="check"><input type="checkbox" name="ok" required> Confirmo</label>
      <fieldset><label class="check"><input type="radio" name="f" value="a" required> A</label>
      <label class="check"><input type="radio" name="f" value="b" required> B</label></fieldset>
      <label class="field">Equipo<select name="team" required><option value="">Elegir</option><option value="1">Uno</option></select></label>`);
    await submit();
    expect(await errors()).toEqual([
      "Completá este campo.",
      "Completá este campo.",
      "Completá este campo.",
    ]);
    // Next to the row, not inside it: the row lays its children side by side.
    expect(await page.locator("label.check .field-error").count()).toBe(0);
    await page.locator("[name=ok]").check();
    await page.locator("[name=f][value=b]").check();
    await page.locator("[name=team]").selectOption("1");
    expect(await errors()).toEqual([]);
  });

  it("opens the fold that hides the field", async () => {
    await loadForm(
      `<details><summary>Más</summary><label class="field">Lugar<input name="place" required></label></details>`,
    );
    await submit();
    expect(await page.locator("details").getAttribute("open")).not.toBeNull();
    expect(await focused()).toBe("place");
  });

  it("keeps the browser's text for a wrong value", async () => {
    await loadForm(`<input type="email" name="email" value="sin-arroba">`);
    const own = await page
      .locator("[name=email]")
      .evaluate((field: HTMLInputElement) => field.validationMessage);
    await submit();
    expect(own).not.toBe("");
    expect(await errors()).toEqual([own]);
  });

  it("only focuses a field that already shows the server's error", async () => {
    await loadForm(
      `<label class="field">Título<input name="title" required aria-invalid="true" aria-describedby="e"><span id="e" class="field-error">Ingresá un título.</span></label>`,
    );
    await submit();
    expect(await errors()).toEqual(["Ingresá un título."]);
    expect(await focused()).toBe("title");
  });

  it("clears when the form resets and when its sheet closes", async () => {
    await loadForm(`<input name="title" required>`);
    await submit();
    await page.evaluate(() => document.querySelector("form")?.reset());
    expect(await errors()).toEqual([]);

    await load(
      `<dialog><form method="dialog"><input name="title" required></form></dialog>`,
    );
    await page.evaluate(() => {
      document.querySelector("dialog")?.showModal();
      document.querySelector("form")?.reportValidity();
    });
    expect(await errors()).toEqual(["Completá este campo."]);
    await page.evaluate(() => document.querySelector("dialog")?.close());
    await expect.poll(errors).toEqual([]);
  });

  it("leaves alone a form that validates by itself", async () => {
    await load(
      `<form novalidate onsubmit="event.preventDefault()"><input name="email" required><button>Guardar</button></form>`,
    );
    await submit();
    expect(await errors()).toEqual([]);
  });

  it("marks a field a screen checks by itself, with its own words", async () => {
    await load(
      `<form><label class="field">Título<input name="title"></label></form>`,
    );
    await page.evaluate(
      `showFieldError(document.querySelector("[name=title]"), "Escribí un título de hasta 200 caracteres.")`,
    );
    expect(await errors()).toEqual([
      "Escribí un título de hasta 200 caracteres.",
    ]);
    expect(await focused()).toBe("title");
    await page.locator("[name=title]").pressSequentially("A");
    expect(await errors()).toEqual([]);
  });
});
