import { test, expect } from "../helpers/local-browser";

// With Supabase configured an anonymous /salida shows the cleanup panel; without
// a backend it shows the setup notice, so this case lives in the authenticated suite.
test("logout limpia cachés propias sin afectar otra aplicación", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const testCache = await caches.open("chrono-public-shell:root:test");
    const unrelated = await caches.open("other-app-test");
    await unrelated.put("/other-app", new Response("other app"));
    await testCache.put("/internal-test", new Response("test only"));
  });
  await page.goto("/salida");
  await expect(
    page.getByText("Podés volver a ingresar o consultar la agenda pública."),
  ).toBeVisible();
  expect(await page.evaluate(() => caches.keys())).toEqual(["other-app-test"]);
});
