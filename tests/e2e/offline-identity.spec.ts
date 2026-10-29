import { expect, test } from "../helpers/local-browser";
import { checkOfflineBrowser } from "../helpers/offline-browser.mjs";

test("offline copy stays isolated across accounts, tabs and logout", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(60_000);
  const checked = await checkOfflineBrowser(page, baseURL!);
  expect(checked).toHaveLength(9);
});
